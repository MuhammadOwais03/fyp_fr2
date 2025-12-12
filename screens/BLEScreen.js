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
} from "react-native";
import { BleManager } from "react-native-ble-plx";
import { Buffer } from "buffer";

const bleManager = new BleManager();

export default function BLEExplorer() {
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [dataStream, setDataStream] = useState([]);
  const [isScanning, setIsScanning] = useState(true);
  const [notifyCharacteristics, setNotifyCharacteristics] = useState([]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Pulse animation for scanning indicator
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

    startScan();

    return () => {
      bleManager.stopDeviceScan();
      bleManager.destroy();
    };
  }, []);

  const connectToDevice = async (device) => {
    try {
      console.log("🔄 Connecting to", device.name);
      const connected = await device.connect();
      setConnectedDevice(connected);
      await connected.discoverAllServicesAndCharacteristics();

      // Find all notify characteristics across all services
      const servicesList = await connected.services();
      const notifyChars = [];

      for (const service of servicesList) {
        if (
          service.uuid.startsWith("00001800") ||
          service.uuid.startsWith("00001801")
        ) {
          continue;
        }

        const characteristics = await connected.characteristicsForService(
          service.uuid
        );

        for (const char of characteristics) {
          if (char.isNotifiable || char.isIndicatable) {
            console.log(
              `📌 Found notify char: ${char.uuid} in service: ${service.uuid}`
            );
            notifyChars.push({
              serviceUUID: service.uuid,
              charUUID: char.uuid,
              isSubscribed: false,
              characteristic: char,
            });
          }
        }
      }

      setNotifyCharacteristics(notifyChars);
      console.log(`✅ Found ${notifyChars.length} notify characteristics`);

      // Fade in animation
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    } catch (err) {
      console.error("⚠ Connection error:", err);
    }
  };

  const subscribeToCharacteristic = async (serviceUUID, charUUID) => {
    try {
      console.log("🔔 Attempting to subscribe to:", charUUID);

      // Try to read the characteristic first to verify it's accessible
      try {
        const char = await connectedDevice.readCharacteristicForService(
          serviceUUID,
          charUUID
        );
        console.log("✅ Characteristic is readable:", char.uuid);
      } catch (readError) {
        console.log(
          "⚠ Characteristic not readable, but may still support notify"
        );
      }

      // Subscribe to notifications
      connectedDevice.monitorCharacteristicForService(
        serviceUUID,
        charUUID,
        (error, characteristic) => {
          if (error) {
            console.error("⚠ Notify error:", error);
            console.error("Error code:", error.errorCode);
            console.error("Reason:", error.reason);

            // Mark as failed
            setNotifyCharacteristics((prev) =>
              prev.map((char) =>
                char.charUUID === charUUID
                  ? {
                      ...char,
                      isSubscribed: false,
                      error: error.reason || "Subscription failed",
                    }
                  : char
              )
            );
            return;
          }

          if (characteristic?.value) {
            try {
              const decoded = Buffer.from(
                characteristic.value,
                "base64"
              ).toString("utf8");
              const timestamp = new Date().toLocaleTimeString();
              console.log("📩 Received:", decoded);

              setDataStream((prev) => [
                {
                  data: decoded,
                  time: timestamp,
                  id: Date.now() + Math.random(),
                },
                ...prev.slice(0, 99), // Keep last 100 messages
              ]);
            } catch (decodeError) {
              console.error("⚠ Decode error:", decodeError);
              // Try hex format if UTF-8 fails
              const hexData = Buffer.from(
                characteristic.value,
                "base64"
              ).toString("hex");
              const timestamp = new Date().toLocaleTimeString();

              setDataStream((prev) => [
                {
                  data: `HEX: ${hexData}`,
                  time: timestamp,
                  id: Date.now() + Math.random(),
                },
                ...prev.slice(0, 99),
              ]);
            }
          }
        }
      );

      // Mark as subscribed
      setNotifyCharacteristics((prev) =>
        prev.map((char) =>
          char.charUUID === charUUID
            ? { ...char, isSubscribed: true, error: null }
            : char
        )
      );

      console.log("✅ Successfully subscribed to:", charUUID);
    } catch (err) {
      console.error("⚠ Subscription setup error:", err);

      // Mark as failed
      setNotifyCharacteristics((prev) =>
        prev.map((char) =>
          char.charUUID === charUUID
            ? { ...char, isSubscribed: false, error: "Failed to subscribe" }
            : char
        )
      );
    }
  };

  const disconnectDevice = async () => {
    try {
      if (connectedDevice) {
        await connectedDevice.cancelConnection();
        setConnectedDevice(null);
        setDataStream([]);
        setNotifyCharacteristics([]);
        console.log("🔌 Disconnected");
      }
    } catch (err) {
      console.error("⚠ Disconnect error:", err);
    }
  };

  const clearData = () => {
    setDataStream([]);
  };

  if (!connectedDevice) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
        <StatusBar barStyle="light-content" backgroundColor="#1e293b" />

        {/* Header */}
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
              BLE Data Monitor
            </Text>
          </View>
          <Text style={{ color: "#94a3b8", textAlign: "center", fontSize: 13 }}>
            Connect to receive live data
          </Text>
        </View>

        {/* Scanning Status Banner */}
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

        {/* Device List */}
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

  return (
    <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
      <StatusBar barStyle="light-content" backgroundColor="#065f46" />

      <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
        {/* Connected Header */}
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

        {/* Notify Characteristics Selection */}
        <View style={{ padding: 16 }}>
          <Text
            style={{
              color: "#94a3b8",
              fontSize: 12,
              fontWeight: "700",
              marginBottom: 12,
              letterSpacing: 0.5,
            }}
          >
            NOTIFY CHARACTERISTICS ({notifyCharacteristics.length})
          </Text>

          {notifyCharacteristics.map((char, index) => (
            <TouchableOpacity
              key={`${char.serviceUUID}-${char.charUUID}-${index}`}
              style={{
                backgroundColor: char.isSubscribed
                  ? "#059669"
                  : char.error
                  ? "#7f1d1d"
                  : "#1e293b",
                borderWidth: 1,
                borderColor: char.isSubscribed
                  ? "#10b981"
                  : char.error
                  ? "#991b1b"
                  : "#334155",
                padding: 14,
                borderRadius: 12,
                marginBottom: 10,
              }}
              onPress={() =>
                subscribeToCharacteristic(char.serviceUUID, char.charUUID)
              }
              activeOpacity={0.7}
              disabled={char.isSubscribed}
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
                      color: char.isSubscribed
                        ? "rgba(255, 255, 255, 0.7)"
                        : char.error
                        ? "#fca5a5"
                        : "#60a5fa",
                      fontWeight: "600",
                      fontSize: 10,
                      marginBottom: 4,
                      letterSpacing: 0.5,
                    }}
                  >
                    SERVICE: {char.serviceUUID.substring(0, 8)}...
                  </Text>
                  <Text
                    style={{
                      color: "#fff",
                      fontSize: 11,
                      fontFamily: "monospace",
                    }}
                  >
                    {char.charUUID}
                  </Text>
                  {char.error && (
                    <Text
                      style={{
                        color: "#fca5a5",
                        fontSize: 9,
                        marginTop: 4,
                      }}
                    >
                      ⚠ {char.error}
                    </Text>
                  )}
                </View>
                {char.isSubscribed && (
                  <View
                    style={{
                      backgroundColor: "rgba(255, 255, 255, 0.2)",
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                  >
                    <Text
                      style={{ color: "#fff", fontSize: 10, fontWeight: "600" }}
                    >
                      ✓ ACTIVE
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}

          {notifyCharacteristics.length === 0 && (
            <View
              style={{
                backgroundColor: "rgba(30, 41, 59, 0.5)",
                borderWidth: 1,
                borderColor: "#334155",
                padding: 20,
                borderRadius: 16,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#94a3b8", textAlign: "center" }}>
                No notify characteristics found on this device
              </Text>
            </View>
          )}
        </View>

        {/* Live Data Stream */}
        <View style={{ flex: 1, paddingHorizontal: 16 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  backgroundColor: "#34d399",
                  borderRadius: 4,
                  marginRight: 8,
                }}
              />
              <Text
                style={{
                  color: "#34d399",
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 0.8,
                }}
              >
                LIVE DATA ({dataStream.length})
              </Text>
            </View>
            {dataStream.length > 0 && (
              <TouchableOpacity
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.2)",
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 8,
                }}
                onPress={clearData}
                activeOpacity={0.7}
              >
                <Text
                  style={{ color: "#f87171", fontSize: 11, fontWeight: "600" }}
                >
                  Clear
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {dataStream.length > 0 ? (
            <FlatList
              data={dataStream}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <View
                  style={{
                    backgroundColor: "rgba(16, 185, 129, 0.1)",
                    borderWidth: 1,
                    borderColor: "rgba(16, 185, 129, 0.2)",
                    padding: 14,
                    borderRadius: 12,
                    marginBottom: 10,
                  }}
                >
                  <Text
                    style={{
                      color: "#64748b",
                      fontSize: 10,
                      marginBottom: 6,
                      fontFamily: "monospace",
                    }}
                  >
                    {item.time}
                  </Text>
                  <Text
                    style={{
                      color: "#fff",
                      fontSize: 15,
                      fontFamily: "monospace",
                    }}
                  >
                    {item.data}
                  </Text>
                </View>
              )}
            />
          ) : (
            <View
              style={{
                backgroundColor: "rgba(30, 41, 59, 0.5)",
                borderWidth: 1,
                borderColor: "#334155",
                padding: 40,
                borderRadius: 16,
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 48, marginBottom: 12 }}>📡</Text>
              <Text style={{ color: "#94a3b8", textAlign: "center" }}>
                Waiting for data...
              </Text>
              <Text
                style={{
                  color: "#64748b",
                  textAlign: "center",
                  fontSize: 12,
                  marginTop: 8,
                }}
              >
                Tap a characteristic above to start receiving
              </Text>
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}
