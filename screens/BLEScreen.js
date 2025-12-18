import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  PermissionsAndroid,
  Platform,
  Animated,
  ActivityIndicator,
  StatusBar,
  Alert,
} from "react-native";
import { BleManager } from "react-native-ble-plx";
import { Buffer } from "buffer";
import RNFS from "react-native-fs";
import Share from "react-native-share";

const bleManager = new BleManager();

export default function BLEExplorer() {
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [currentIMUData, setCurrentIMUData] = useState({
    imu1: { yaw: 0, pitch: 0, roll: 0 },
    imu2: { yaw: 0, pitch: 0, roll: 0 },
  });

  // Session Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [sessionData, setSessionData] = useState([]);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [repetitionCount, setRepetitionCount] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recordPulseAnim = useRef(new Animated.Value(1)).current;
  const subscribedRef = useRef(false);

  // Repetition detection states
  const repStateRef = useRef("DOWN");
  const lastRepTimeRef = useRef(0);
  const isRecordingRef = useRef(false);

  // ⚙️ CALIBRATION SETTINGS
  const KNEE_UP_ANGLE = 70;
  const KNEE_DOWN_ANGLE = 20;
  const MIN_REP_TIME = 500;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  useEffect(() => {
    if (isRecording) {
      const recordPulse = Animated.loop(
        Animated.sequence([
          Animated.timing(recordPulseAnim, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(recordPulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      recordPulse.start();
      return () => recordPulse.stop();
    }
  }, [isRecording]);

  useEffect(() => {
    startScan();
    return () => {
      bleManager.stopDeviceScan();
      bleManager.destroy();
    };
  }, []);

  const startScan = async () => {
    if (Platform.OS === "android" && Platform.Version >= 23) {
      await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
    }

    console.log("🔍 Scanning for BLE devices...");
    setDevices([]);
    setIsScanning(true);

    bleManager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.error("❌ Scan error:", error);
        return;
      }

      if (device?.name) {
        setDevices((prevDevices) => {
          const exists = prevDevices.some((d) => d.id === device.id);
          if (!exists) {
            return [...prevDevices, device];
          }
          return prevDevices;
        });
      }
    });

    setTimeout(() => {
      bleManager.stopDeviceScan();
      setIsScanning(false);
      console.log("⏹ Scan stopped.");
    }, 8000);
  };

  const connectToDevice = async (device) => {
    console.log("🔄 Connecting to", device.name);

    const connected = await device.connect();
    await connected.discoverAllServicesAndCharacteristics();
    await connected.requestMTU(185);

    setConnectedDevice(connected);
    console.log("✅ Connected & ready");

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    subscribeToCharacteristic(
      connected,
      "4fafc201-1fb5-459e-8fcc-c5c9c331914b",
      "beb5483e-36e1-4688-b7f5-ea07361b26a8"
    );
  };

  const detectRepetition = (thighPitch, shinPitch) => {
    const kneeAngle = Math.abs(shinPitch - thighPitch);
    const now = Date.now();

    console.log(`Knee Angle: ${kneeAngle.toFixed(1)}° | State: ${repStateRef.current} | Thigh: ${thighPitch.toFixed(1)}° | Shin: ${shinPitch.toFixed(1)}°`);

    if (repStateRef.current === "DOWN" && kneeAngle > KNEE_UP_ANGLE) {
      repStateRef.current = "UP";
      console.log("🔼 Leg raised (UP state)");
    } 
    else if (
      repStateRef.current === "UP" &&
      kneeAngle < KNEE_DOWN_ANGLE &&
      now - lastRepTimeRef.current > MIN_REP_TIME
    ) {
      repStateRef.current = "DOWN";
      lastRepTimeRef.current = now;
      setRepetitionCount((prev) => prev + 1);
      console.log(`✅ REP COUNTED! Total: ${repetitionCount + 1} | Knee Angle: ${kneeAngle.toFixed(1)}°`);
    }
  };

  const subscribeToCharacteristic = (device, serviceUUID, charUUID) => {
    if (subscribedRef.current) {
      console.log("⚠ Already subscribed");
      return;
    }

    subscribedRef.current = true;
    console.log("🔔 Subscribing to IMU notifications");

    device.monitorCharacteristicForService(
      serviceUUID,
      charUUID,
      (error, characteristic) => {
        if (error) {
          console.error("❌ Notify error:", error);
          subscribedRef.current = false;
          return;
        }

        if (!characteristic?.value) return;

        const bytes = Buffer.from(characteristic.value, "base64");
        if (bytes.length !== 12) return;

        const values = [];
        for (let i = 0; i < 12; i += 2) {
          let v = bytes[i] | (bytes[i + 1] << 8);
          if (v > 32767) v -= 65536;
          values.push(v / 10);
        }

        const timestamp = new Date();

        const newIMUData = {
          imu1: { yaw: values[0], pitch: values[2], roll: values[1] },
          imu2: { yaw: values[3], pitch: values[5], roll: values[4] },
        };

        setCurrentIMUData(newIMUData);

        if (isRecordingRef.current) {
          const thighPitch = values[2];
          const shinPitch = values[5];
          detectRepetition(thighPitch, shinPitch);
        }

        if (isRecordingRef.current) {
          const sessionEntry = {
            timestamp: timestamp.toISOString(),
            elapsedTime: (timestamp - sessionStartTime) / 1000,
            imu1_yaw: values[0],
            imu1_roll: values[1],
            imu1_pitch: values[2],
            imu2_yaw: values[3],
            imu2_roll: values[4],
            imu2_pitch: values[5],
          };
          setSessionData((prev) => [...prev, sessionEntry]);
        }
      }
    );
  };

  const startSession = () => {
    setIsRecording(true);
    isRecordingRef.current = true;
    setSessionData([]);
    setSessionStartTime(new Date());
    setRepetitionCount(0);
    repStateRef.current = "DOWN";
    lastRepTimeRef.current = 0;
    console.log("🎬 Session started");
    Alert.alert("Session Started", "Recording leg raises...");
  };

  const stopSession = async () => {
    setIsRecording(false);
    isRecordingRef.current = false;
    console.log("⏹ Session stopped");

    if (sessionData.length === 0) {
      Alert.alert("No Data", "No data was recorded during this session.");
      return;
    }

    try {
      const csvHeader = "Timestamp,Elapsed Time (s),IMU1 Yaw,IMU1 Roll,IMU1 Pitch,IMU2 Yaw,IMU2 Roll,IMU2 Pitch\n";
      const csvRows = sessionData
        .map((entry) =>
          `${entry.timestamp},${entry.elapsedTime.toFixed(2)},${entry.imu1_yaw.toFixed(2)},${entry.imu1_roll.toFixed(2)},${entry.imu1_pitch.toFixed(2)},${entry.imu2_yaw.toFixed(2)},${entry.imu2_roll.toFixed(2)},${entry.imu2_pitch.toFixed(2)}`
        )
        .join("\n");

      const csvContent = csvHeader + csvRows;
      const summary = `\n\nSession Summary\nTotal Samples,${sessionData.length}\nRepetitions Counted,${repetitionCount}\nDuration (s),${((new Date() - sessionStartTime) / 1000).toFixed(2)}\n`;
      const finalContent = csvContent + summary;

      const fileName = `LegRaise_Session_${new Date().toISOString().replace(/:/g, "-")}.csv`;
      const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;

      await RNFS.writeFile(filePath, finalContent, "utf8");
      console.log("✅ CSV saved:", filePath);

      Alert.alert(
        "Session Saved",
        `Data saved with ${sessionData.length} samples and ${repetitionCount} leg raises.\n\nWould you like to share the file?`,
        [
          {
            text: "Share",
            onPress: async () => {
              try {
                await Share.open({
                  title: "Share Leg Raise Session Data",
                  url: `file://${filePath}`,
                  type: "text/csv",
                });
              } catch (error) {
                console.log("Share cancelled or error:", error);
              }
            },
          },
          { text: "OK", style: "cancel" },
        ]
      );
    } catch (error) {
      console.error("❌ Error saving CSV:", error);
      Alert.alert("Error", "Failed to save session data: " + error.message);
    }
  };

  const disconnectDevice = async () => {
    try {
      if (isRecording) {
        Alert.alert(
          "Recording in Progress",
          "Please stop the session before disconnecting.",
          [{ text: "OK" }]
        );
        return;
      }

      if (connectedDevice) {
        await connectedDevice.cancelConnection();
        setConnectedDevice(null);
        setSelectedExercise(null);
        subscribedRef.current = false;
        setCurrentIMUData({
          imu1: { yaw: 0, pitch: 0, roll: 0 },
          imu2: { yaw: 0, pitch: 0, roll: 0 },
        });
        setSessionData([]);
        setRepetitionCount(0);
        console.log("🔌 Disconnected");
      }
    } catch (err) {
      console.error("⚠ Disconnect error:", err);
    }
  };

  // BLUETOOTH SCAN SCREEN
  if (!connectedDevice) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
        <StatusBar barStyle="light-content" backgroundColor="#1e293b" />

        <View
          style={{
            backgroundColor: "#1e293b",
            paddingTop: 48,
            paddingBottom: 20,
            paddingHorizontal: 20,
            borderBottomWidth: 1,
            borderBottomColor: "#334155",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 8,
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                backgroundColor: "#3b82f6",
                borderRadius: 5,
                marginRight: 10,
              }}
            />
            <Text style={{ color: "#fff", fontSize: 24, fontWeight: "bold" }}>
              BLE IMU Monitor
            </Text>
          </View>
          <Text style={{ color: "#94a3b8", textAlign: "center", fontSize: 13 }}>
            Connect to receive live IMU data
          </Text>
        </View>

        {isScanning && (
          <View
            style={{
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              borderWidth: 1,
              borderColor: "rgba(59, 130, 246, 0.2)",
              marginHorizontal: 16,
              marginTop: 20,
              padding: 16,
              borderRadius: 16,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <ActivityIndicator size="small" color="#3b82f6" />
            </Animated.View>
            <Text
              style={{ color: "#60a5fa", marginLeft: 12, fontWeight: "600" }}
            >
              Scanning for devices...
            </Text>
          </View>
        )}

        {!isScanning && (
          <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
            <TouchableOpacity
              style={{
                backgroundColor: "#3b82f6",
                padding: 16,
                borderRadius: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#3b82f6",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 5,
              }}
              onPress={startScan}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 20, marginRight: 8 }}>🔍</Text>
              <Text
                style={{
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: "700",
                  letterSpacing: 0.5,
                }}
              >
                Scan Again
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <FlatList
          data={devices}
          contentContainerStyle={{ padding: 16, paddingTop: 12 }}
          keyExtractor={(item) => `${item.id}-${item.name || "unknown"}`}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={{
                backgroundColor: "#1e293b",
                borderWidth: 1,
                borderColor: "#334155",
                padding: 18,
                borderRadius: 16,
                marginBottom: 12,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 8,
                elevation: 5,
              }}
              onPress={() => connectToDevice(item)}
              activeOpacity={0.7}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: "#fff",
                      fontSize: 17,
                      fontWeight: "bold",
                      marginBottom: 4,
                    }}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={{
                      color: "#64748b",
                      fontSize: 11,
                      fontFamily: "monospace",
                    }}
                  >
                    {item.id}
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: "rgba(59, 130, 246, 0.2)",
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 12,
                  }}
                >
                  <Text
                    style={{
                      color: "#60a5fa",
                      fontWeight: "600",
                      fontSize: 13,
                    }}
                  >
                    Connect
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            !isScanning ? (
              <View
                style={{
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 80,
                }}
              >
                <View
                  style={{
                    width: 80,
                    height: 80,
                    backgroundColor: "#1e293b",
                    borderRadius: 40,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 16,
                  }}
                >
                  <Text style={{ fontSize: 36 }}>📡</Text>
                </View>
                <Text
                  style={{
                    color: "#94a3b8",
                    fontSize: 16,
                    textAlign: "center",
                  }}
                >
                  No devices found
                </Text>
                <Text
                  style={{
                    color: "#64748b",
                    fontSize: 13,
                    textAlign: "center",
                    marginTop: 8,
                    paddingHorizontal: 32,
                  }}
                >
                  Make sure Bluetooth is enabled and your device is nearby
                </Text>
              </View>
            ) : null
          }
        />
      </View>
    );
  }

  // EXERCISE SELECTION SCREEN
  if (connectedDevice && !selectedExercise) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
        <StatusBar barStyle="light-content" backgroundColor="#1e293b" />

        <View
          style={{
            backgroundColor: "#1e293b",
            paddingTop: 48,
            paddingBottom: 20,
            paddingHorizontal: 20,
            borderBottomWidth: 1,
            borderBottomColor: "#334155",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flex: 1 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    backgroundColor: "#10b981",
                    borderRadius: 4,
                    marginRight: 8,
                  }}
                />
                <Text
                  style={{
                    color: "#34d399",
                    fontSize: 12,
                    fontWeight: "700",
                    letterSpacing: 0.5,
                  }}
                >
                  CONNECTED
                </Text>
              </View>
              <Text style={{ color: "#fff", fontSize: 20, fontWeight: "bold" }}>
                {connectedDevice.name}
              </Text>
            </View>
            <TouchableOpacity
              style={{
                backgroundColor: "rgba(239, 68, 68, 0.2)",
                borderWidth: 1,
                borderColor: "rgba(239, 68, 68, 0.3)",
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 12,
              }}
              onPress={disconnectDevice}
              activeOpacity={0.7}
            >
              <Text style={{ color: "#f87171", fontWeight: "600" }}>
                Disconnect
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flex: 1, justifyContent: "start", paddingHorizontal: 24, paddingTop: 40 }}>
          <View style={{ alignItems: "center", marginBottom: 48 }}>
            <Text
              style={{
                color: "#fff",
                fontSize: 28,
                fontWeight: "bold",
                marginBottom: 8,
              }}
            >
              Select Exercise
            </Text>
            <Text style={{ color: "#94a3b8", fontSize: 14, textAlign: "center" }}>
              Choose an exercise to start tracking
            </Text>
          </View>

          <TouchableOpacity
            style={{
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              borderWidth: 2,
              borderColor: "#3b82f6",
              padding: 24,
              borderRadius: 20,
              shadowColor: "#3b82f6",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 12,
              elevation: 8,
            }}
            onPress={() => setSelectedExercise("leg_raise")}
            activeOpacity={0.8}
          >
            <View style={{ alignItems: "center", flexDirection: "row", justifyContent: "space-between" }}>
               <Text
                style={{
                  color: "#fff",
                  fontSize: 24,
                  fontWeight: "bold",
                  marginBottom: 8,
                }}
              >
                Leg Raise
              </Text>
              <Text style={{ fontSize: 64, marginBottom: 16 }}>🦵</Text>
             
              {/* <Text
                style={{
                  color: "#94a3b8",
                  fontSize: 14,
                  textAlign: "center",
                }}
              >
                Track knee angle and count repetitions
              </Text> */}
            </View>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // DASHBOARD SCREEN
  return (
    <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
      <StatusBar barStyle="light-content" backgroundColor="#065f46" />

      <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
        {/* Header */}
        <View
          style={{
            backgroundColor: "rgba(16, 185, 129, 0.1)",
            borderBottomWidth: 1,
            borderBottomColor: "rgba(16, 185, 129, 0.2)",
            paddingTop: 48,
            paddingBottom: 20,
            paddingHorizontal: 20,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <TouchableOpacity
              style={{
                backgroundColor: "rgba(100, 116, 139, 0.2)",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
              }}
              onPress={() => setSelectedExercise(null)}
              activeOpacity={0.7}
            >
              <Text style={{ color: "#94a3b8", fontWeight: "600" }}>
                ← Back
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                backgroundColor: "rgba(239, 68, 68, 0.2)",
                borderWidth: 1,
                borderColor: "rgba(239, 68, 68, 0.3)",
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 12,
              }}
              onPress={disconnectDevice}
              activeOpacity={0.7}
            >
              <Text style={{ color: "#f87171", fontWeight: "600" }}>
                Disconnect
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 48, marginBottom: 8 }}>🦵</Text>
            <Text style={{ color: "#fff", fontSize: 24, fontWeight: "bold" }}>
              Leg Raise Tracker
            </Text>
          </View>
        </View>

        {/* Session Controls */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
          {!isRecording ? (
            <TouchableOpacity
              style={{
                backgroundColor: "rgba(16, 185, 129, 0.2)",
                borderWidth: 2,
                borderColor: "#10b981",
                padding: 16,
                borderRadius: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
              }}
              onPress={startSession}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 20, marginRight: 8 }}>▶️</Text>
              <Text
                style={{
                  color: "#10b981",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Start Session
              </Text>
            </TouchableOpacity>
          ) : (
            <View>
              <TouchableOpacity
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.2)",
                  borderWidth: 2,
                  borderColor: "#ef4444",
                  padding: 16,
                  borderRadius: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 12,
                }}
                onPress={stopSession}
                activeOpacity={0.7}
              >
                <Animated.View
                  style={{ transform: [{ scale: recordPulseAnim }] }}
                >
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      backgroundColor: "#ef4444",
                      borderRadius: 2,
                      marginRight: 10,
                    }}
                  />
                </Animated.View>
                <Text
                  style={{
                    color: "#ef4444",
                    fontSize: 16,
                    fontWeight: "700",
                  }}
                >
                  Stop Session & Save CSV
                </Text>
              </TouchableOpacity>

              {/* Recording Stats */}
              <View
                style={{
                  backgroundColor: "rgba(59, 130, 246, 0.1)",
                  borderWidth: 1,
                  borderColor: "rgba(59, 130, 246, 0.3)",
                  padding: 14,
                  borderRadius: 12,
                  flexDirection: "row",
                  justifyContent: "space-around",
                }}
              >
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}
                  >
                    SAMPLES
                  </Text>
                  <Text
                    style={{
                      color: "#60a5fa",
                      fontSize: 20,
                      fontWeight: "bold",
                    }}
                  >
                    {sessionData.length}
                  </Text>
                </View>
                <View style={{ width: 1, backgroundColor: "#334155" }} />
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}
                  >
                    REPS
                  </Text>
                  <Text
                    style={{
                      color: "#10b981",
                      fontSize: 20,
                      fontWeight: "bold",
                    }}
                  >
                    {repetitionCount}
                  </Text>
                </View>
                <View style={{ width: 1, backgroundColor: "#334155" }} />
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}
                  >
                    DURATION
                  </Text>
                  <Text
                    style={{
                      color: "#a855f7",
                      fontSize: 20,
                      fontWeight: "bold",
                    }}
                  >
                    {sessionStartTime
                      ? Math.floor((new Date() - sessionStartTime) / 1000)
                      : 0}
                    s
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Live IMU Dashboard */}
        <View style={{ flex: 1, padding: 16 }}>
          {/* IMU 1 - THIGH */}
          <View
            style={{
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              borderWidth: 2,
              borderColor: "rgba(59, 130, 246, 0.3)",
              borderRadius: 16,
              padding: 16,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  backgroundColor: "#3b82f6",
                  borderRadius: 5,
                  marginRight: 8,
                }}
              />
              <Text
                style={{
                  color: "#60a5fa",
                  fontSize: 16,
                  fontWeight: "bold",
                }}
              >
                IMU #1 (THIGH)
              </Text>
            </View>

            <View style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Yaw:
                </Text>
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu1.yaw.toFixed(1)}°
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Pitch:
                </Text>
                <Text
                  style={{
                    color: "#10b981",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu1.pitch.toFixed(1)}°
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Roll:
                </Text>
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu1.roll.toFixed(1)}°
                </Text>
              </View>
            </View>
          </View>

          {/* IMU 2 - SHIN */}
          <View
            style={{
              backgroundColor: "rgba(168, 85, 247, 0.1)",
              borderWidth: 2,
              borderColor: "rgba(168, 85, 247, 0.3)",
              borderRadius: 16,
              padding: 16,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  backgroundColor: "#a855f7",
                  borderRadius: 5,
                  marginRight: 8,
                }}
              />
              <Text
                style={{
                  color: "#c084fc",
                  fontSize: 16,
                  fontWeight: "bold",
                }}
              >
                IMU #2 (SHIN)
              </Text>
            </View>

            <View style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Yaw:
                </Text>
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu2.yaw.toFixed(1)}°
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Pitch:
                </Text>
                <Text
                  style={{
                    color: "#10b981",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu2.pitch.toFixed(1)}°
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}
                >
                  Roll:
                </Text>
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 24,
                    fontWeight: "bold",
                    fontFamily: "monospace",
                  }}
                >
                  {currentIMUData.imu2.roll.toFixed(1)}°
                </Text>
              </View>
            </View>
          </View>

          {/* Knee Angle Combined */}
          <View
            style={{
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              borderWidth: 2,
              borderColor: "rgba(16, 185, 129, 0.3)",
              borderRadius: 16,
              padding: 20,
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: "#34d399",
                fontSize: 14,
                fontWeight: "700",
                marginBottom: 8,
                letterSpacing: 1,
              }}
            >
              KNEE ANGLE
            </Text>
            <Text
              style={{
                color: "#10b981",
                fontSize: 56,
                fontWeight: "bold",
                fontFamily: "monospace",
              }}
            >
              {Math.abs(currentIMUData.imu2.pitch - currentIMUData.imu1.pitch).toFixed(1)}°
            </Text>
            <Text
              style={{
                color: "#94a3b8",
                fontSize: 12,
                marginTop: 4,
              }}
            >
              |Shin Pitch - Thigh Pitch|
            </Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}