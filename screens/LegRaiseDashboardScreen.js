// // src/screens/LegRaiseDashboardScreen.js
// import React, { useState, useEffect, useRef } from "react";
// import {
//   View,
//   Text,
//   TouchableOpacity,
//   Alert,
//   Animated,
//   StatusBar,
// } from "react-native";
// import { connectAndSetup, disconnectDevice } from "../services/bleService";
// import { detectRepetition } from "../utils/repetitionDetector";
// import RNFS from "react-native-fs";
// import Share from "react-native-share";
// import IMUCard from "../components/IMUCard";

// export default function LegRaiseDashboardScreen({ route, navigation }) {
//   const { device } = route.params;

//   const [imuData, setImuData] = useState({
//     imu1: { yaw: 0, pitch: 0, roll: 0 },
//     imu2: { yaw: 0, pitch: 0, roll: 0 },
//   });
//   const [kneeAngle, setKneeAngle] = useState(0);
//   const [isRecording, setIsRecording] = useState(false);
//   const [sessionData, setSessionData] = useState([]);
//   const [repCount, setRepCount] = useState(0);
//   const [sessionStartTime, setSessionStartTime] = useState(null);

//   const fadeAnim = useRef(new Animated.Value(0)).current;
//   const recordPulseAnim = useRef(new Animated.Value(1)).current;

//   // Animation: Fade in on mount
//   useEffect(() => {
//     Animated.timing(fadeAnim, {
//       toValue: 1,
//       duration: 500,
//       useNativeDriver: true,
//     }).start();
//   }, []);

//   // Animation: Pulsing red dot when recording
//   useEffect(() => {
//     if (isRecording) {
//       const pulse = Animated.loop(
//         Animated.sequence([
//           Animated.timing(recordPulseAnim, {
//             toValue: 1.3,
//             duration: 800,
//             useNativeDriver: true,
//           }),
//           Animated.timing(recordPulseAnim, {
//             toValue: 1,
//             duration: 800,
//             useNativeDriver: true,
//           }),
//         ])
//       );
//       pulse.start();
//       return () => pulse.stop();
//     } else {
//       recordPulseAnim.setValue(1);
//     }
//   }, [isRecording]);

//   const handleData = (parsedData, rawValues) => {
//     setImuData(parsedData);

//     // rawValues[2] = imu1.pitch (thigh), rawValues[5] = imu2.pitch (shin)
//     const angle = detectRepetition(rawValues[2], rawValues[5], () =>
//       setRepCount((c) => c + 1)
//     );
//     setKneeAngle(angle);

//     if (isRecording) {
//       const timestamp = new Date();
//       const elapsed = sessionStartTime ? (timestamp - sessionStartTime) / 1000 : 0;

//       setSessionData((prev) => [
//         ...prev,
//         {
//           timestamp: timestamp.toISOString(),
//           elapsedTime: elapsed,
//           imu1_yaw: parsedData.imu1.yaw,
//           imu1_roll: parsedData.imu1.roll,
//           imu1_pitch: parsedData.imu1.pitch,
//           imu2_yaw: parsedData.imu2.yaw,
//           imu2_roll: parsedData.imu2.roll,
//           imu2_pitch: parsedData.imu2.pitch,
//         },
//       ]);
//     }
//   };

//   useEffect(() => {
//     connectAndSetup(device, handleData);

//     return () => {
//       disconnectDevice(device);
//     };
//   }, [device]);

//   const startSession = () => {
//     setIsRecording(true);
//     setSessionStartTime(new Date());
//     setSessionData([]);
//     setRepCount(0);
//     Alert.alert("Session Started", "Recording leg raises...");
//   };

//   const stopSession = async () => {
//     setIsRecording(false);

//     if (sessionData.length === 0) {
//       Alert.alert("No Data", "No data was recorded during this session.");
//       return;
//     }

//     try {
//       const csvHeader =
//         "Timestamp,Elapsed Time (s),IMU1 Yaw,IMU1 Roll,IMU1 Pitch,IMU2 Yaw,IMU2 Roll,IMU2 Pitch\n";
//       const csvRows = sessionData
//         .map(
//           (entry) =>
//             `${entry.timestamp},${entry.elapsedTime.toFixed(2)},` +
//             `${entry.imu1_yaw.toFixed(2)},${entry.imu1_roll.toFixed(2)},${entry.imu1_pitch.toFixed(2)},` +
//             `${entry.imu2_yaw.toFixed(2)},${entry.imu2_roll.toFixed(2)},${entry.imu2_pitch.toFixed(2)}`
//         )
//         .join("\n");

//       const duration = sessionStartTime
//         ? ((new Date() - sessionStartTime) / 1000).toFixed(2)
//         : "0.00";

//       const summary = `\n\nSession Summary\nTotal Samples,${sessionData.length}\nRepetitions Counted,${repCount}\nDuration (s),${duration}\n`;
//       const finalContent = csvHeader + csvRows + summary;

//       const fileName = `LegRaise_Session_${new Date()
//         .toISOString()
//         .replace(/:/g, "-")}.csv`;
//       const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;

//       await RNFS.writeFile(filePath, finalContent, "utf8");

//       Alert.alert(
//         "Session Saved",
//         `Data saved with ${sessionData.length} samples and ${repCount} leg raises.\n\nShare the file?`,
//         [
//           {
//             text: "Share",
//             onPress: async () => {
//               try {
//                 await Share.open({
//                   title: "Share Leg Raise Session Data",
//                   url: `file://${filePath}`,
//                   type: "text/csv",
//                 });
//               } catch (err) {
//                 if (err.message !== "User did not share") {
//                   console.log("Share error:", err);
//                 }
//               }
//             },
//           },
//           { text: "OK", style: "cancel" },
//         ]
//       );
//     } catch (error) {
//       console.error("Save error:", error);
//       Alert.alert("Error", "Failed to save session: " + error.message);
//     }
//   };

// //   const goBack = () => navigation.navigate("Exercise");
// const goBack = () => navigation.navigate("Exercise", { device });
//   const disconnect = () => {
//     if (isRecording) {
//       Alert.alert(
//         "Recording in Progress",
//         "Please stop the session before disconnecting.",
//         [{ text: "OK" }]
//       );
//       return;
//     }
//     disconnectDevice(device);
//     navigation.navigate("Scan");
//   };

//   return (
//     <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
//       <StatusBar barStyle="light-content" backgroundColor="#065f46" />

//       <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
//         {/* Header */}
//         <View
//           style={{
//             backgroundColor: "rgba(16, 185, 129, 0.1)",
//             borderBottomWidth: 1,
//             borderBottomColor: "rgba(16, 185, 129, 0.2)",
//             paddingTop: 48,
//             paddingBottom: 20,
//             paddingHorizontal: 20,
//           }}
//         >
//           <View
//             style={{
//               flexDirection: "row",
//               alignItems: "center",
//               justifyContent: "space-between",
//               marginBottom: 12,
//             }}
//           >
//             <TouchableOpacity
//               onPress={goBack}
//               style={{
//                 backgroundColor: "rgba(100, 116, 139, 0.2)",
//                 paddingHorizontal: 12,
//                 paddingVertical: 6,
//                 borderRadius: 8,
//               }}
//             >
//               <Text style={{ color: "#94a3b8", fontWeight: "600" }}>← Back</Text>
//             </TouchableOpacity>

//             <TouchableOpacity
//               onPress={disconnect}
//               style={{
//                 backgroundColor: "rgba(239, 68, 68, 0.2)",
//                 borderWidth: 1,
//                 borderColor: "rgba(239, 68, 68, 0.3)",
//                 paddingHorizontal: 16,
//                 paddingVertical: 8,
//                 borderRadius: 12,
//               }}
//             >
//               <Text style={{ color: "#f87171", fontWeight: "600" }}>
//                 Disconnect
//               </Text>
//             </TouchableOpacity>
//           </View>

//           <View style={{ alignItems: "center" }}>
//             <Text style={{ fontSize: 48, marginBottom: 8 }}>Leg Raise</Text>
//             <Text style={{ color: "#fff", fontSize: 24, fontWeight: "bold" }}>
//               Leg Raise Tracker
//             </Text>
//           </View>
//         </View>

//         {/* Session Controls */}
//         <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
//           {!isRecording ? (
//             <TouchableOpacity
//               onPress={startSession}
//               style={{
//                 backgroundColor: "rgba(16, 185, 129, 0.2)",
//                 borderWidth: 2,
//                 borderColor: "#10b981",
//                 padding: 16,
//                 borderRadius: 16,
//                 flexDirection: "row",
//                 alignItems: "center",
//                 justifyContent: "center",
//               }}
//             >
//               <Text style={{ fontSize: 20, marginRight: 8 }}>Start</Text>
//               <Text
//                 style={{
//                   color: "#10b981",
//                   fontSize: 16,
//                   fontWeight: "700",
//                 }}
//               >
//                 Start Session
//               </Text>
//             </TouchableOpacity>
//           ) : (
//             <View>
//               <TouchableOpacity
//                 onPress={stopSession}
//                 style={{
//                   backgroundColor: "rgba(239, 68, 68, 0.2)",
//                   borderWidth: 2,
//                   borderColor: "#ef4444",
//                   padding: 16,
//                   borderRadius: 16,
//                   flexDirection: "row",
//                   alignItems: "center",
//                   justifyContent: "center",
//                   marginBottom: 12,
//                 }}
//               >
//                 <Animated.View style={{ transform: [{ scale: recordPulseAnim }] }}>
//                   <View
//                     style={{
//                       width: 12,
//                       height: 12,
//                       backgroundColor: "#ef4444",
//                       borderRadius: 6,
//                       marginRight: 10,
//                     }}
//                   />
//                 </Animated.View>
//                 <Text
//                   style={{
//                     color: "#ef4444",
//                     fontSize: 16,
//                     fontWeight: "700",
//                   }}
//                 >
//                   Stop Session & Save CSV
//                 </Text>
//               </TouchableOpacity>

//               {/* Live Stats */}
//               <View
//                 style={{
//                   backgroundColor: "rgba(59, 130, 246, 0.1)",
//                   borderWidth: 1,
//                   borderColor: "rgba(59, 130, 246, 0.3)",
//                   padding: 14,
//                   borderRadius: 12,
//                   flexDirection: "row",
//                   justifyContent: "space-around",
//                 }}
//               >
//                 <View style={{ alignItems: "center" }}>
//                   <Text style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}>
//                     SAMPLES
//                   </Text>
//                   <Text style={{ color: "#60a5fa", fontSize: 20, fontWeight: "bold" }}>
//                     {sessionData.length}
//                   </Text>
//                 </View>
//                 <View style={{ width: 1, backgroundColor: "#334155" }} />
//                 <View style={{ alignItems: "center" }}>
//                   <Text style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}>
//                     REPS
//                   </Text>
//                   <Text style={{ color: "#10b981", fontSize: 20, fontWeight: "bold" }}>
//                     {repCount}
//                   </Text>
//                 </View>
//                 <View style={{ width: 1, backgroundColor: "#334155" }} />
//                 <View style={{ alignItems: "center" }}>
//                   <Text style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}>
//                     DURATION
//                   </Text>
//                   <Text style={{ color: "#a855f7", fontSize: 20, fontWeight: "bold" }}>
//                     {sessionStartTime
//                       ? Math.floor((new Date() - sessionStartTime) / 1000)
//                       : 0}s
//                   </Text>
//                 </View>
//               </View>
//             </View>
//           )}
//         </View>

//         {/* Live IMU Data */}
//         <View style={{ flex: 1, padding: 16 }}>
//           <IMUCard title="IMU #1 (THIGH)" color="59,130,246" data={imuData.imu1} />
//           <IMUCard title="IMU #2 (SHIN)" color="168,85,247" data={imuData.imu2} />

//           {/* Knee Angle */}
//           <View
//             style={{
//               backgroundColor: "rgba(16, 185, 129, 0.1)",
//               borderWidth: 2,
//               borderColor: "rgba(16, 185, 129, 0.3)",
//               borderRadius: 16,
//               padding: 20,
//               alignItems: "center",
//               marginTop: 12,
//             }}
//           >
//             <Text
//               style={{
//                 color: "#34d399",
//                 fontSize: 14,
//                 fontWeight: "700",
//                 marginBottom: 8,
//                 letterSpacing: 1,
//               }}
//             >
//               KNEE ANGLE
//             </Text>
//             <Text
//               style={{
//                 color: "#10b981",
//                 fontSize: 56,
//                 fontWeight: "bold",
//                 fontFamily: "monospace",
//               }}
//             >
//               {kneeAngle.toFixed(1)}°
//             </Text>
//             <Text style={{ color: "#94a3b8", fontSize: 12, marginTop: 4 }}>
//               |Shin Pitch - Thigh Pitch|
//             </Text>
//           </View>
//         </View>
//       </Animated.View>
//     </View>
//   );
// }

// src/screens/LegRaiseDashboardScreen.js
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Animated,
  StatusBar,
  StyleSheet,
  ScrollView,
} from "react-native";
import { connectAndSetup, disconnectDevice } from "../services/bleService";
import { detectRepetition } from "../utils/repetitionDetector";
import RNFS from "react-native-fs";
import Share from "react-native-share";
import IMUCard from "../components/IMUCard";

export default function LegRaiseDashboardScreen({ route, navigation }) {
  const { device } = route.params;

  const [imuData, setImuData] = useState({
    imu1: { yaw: 0, pitch: 0, roll: 0 },
    imu2: { yaw: 0, pitch: 0, roll: 0 },
  });
  const [kneeAngle, setKneeAngle] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [sessionData, setSessionData] = useState([]);
  const [repCount, setRepCount] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const recordPulseAnim = useRef(new Animated.Value(1)).current;
  const angleScaleAnim = useRef(new Animated.Value(1)).current;

  // Animation: Fade in on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Animation: Pulsing red dot when recording
  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(recordPulseAnim, {
            toValue: 1.3,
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
      pulse.start();
      return () => pulse.stop();
    } else {
      recordPulseAnim.setValue(1);
    }
  }, [isRecording]);

  // Animation: Pulse angle display on change
  useEffect(() => {
    Animated.sequence([
      Animated.timing(angleScaleAnim, {
        toValue: 1.05,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(angleScaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [kneeAngle]);

  const handleData = (parsedData, rawValues) => {
    setImuData(parsedData);

    const angle = detectRepetition(rawValues[2], rawValues[5], () =>
      setRepCount((c) => c + 1)
    );
    setKneeAngle(angle);

    if (isRecording) {
      const timestamp = new Date();
      const elapsed = sessionStartTime ? (timestamp - sessionStartTime) / 1000 : 0;

      setSessionData((prev) => [
        ...prev,
        {
          timestamp: timestamp.toISOString(),
          elapsedTime: elapsed,
          imu1_yaw: parsedData.imu1.yaw,
          imu1_roll: parsedData.imu1.roll,
          imu1_pitch: parsedData.imu1.pitch,
          imu2_yaw: parsedData.imu2.yaw,
          imu2_roll: parsedData.imu2.roll,
          imu2_pitch: parsedData.imu2.pitch,
        },
      ]);
    }
  };

  useEffect(() => {
    connectAndSetup(device, handleData);
    return () => {
      disconnectDevice(device);
    };
  }, [device]);

  const startSession = () => {
    setIsRecording(true);
    setSessionStartTime(new Date());
    setSessionData([]);
    setRepCount(0);
    Alert.alert("Session Started", "Recording leg raises...");
  };

  const stopSession = async () => {
    setIsRecording(false);

    if (sessionData.length === 0) {
      Alert.alert("No Data", "No data was recorded during this session.");
      return;
    }

    try {
      const csvHeader =
        "Timestamp,Elapsed Time (s),IMU1 Yaw,IMU1 Roll,IMU1 Pitch,IMU2 Yaw,IMU2 Roll,IMU2 Pitch\n";
      const csvRows = sessionData
        .map(
          (entry) =>
            `${entry.timestamp},${entry.elapsedTime.toFixed(2)},` +
            `${entry.imu1_yaw.toFixed(2)},${entry.imu1_roll.toFixed(2)},${entry.imu1_pitch.toFixed(2)},` +
            `${entry.imu2_yaw.toFixed(2)},${entry.imu2_roll.toFixed(2)},${entry.imu2_pitch.toFixed(2)}`
        )
        .join("\n");

      const duration = sessionStartTime
        ? ((new Date() - sessionStartTime) / 1000).toFixed(2)
        : "0.00";

      const summary = `\n\nSession Summary\nTotal Samples,${sessionData.length}\nRepetitions Counted,${repCount}\nDuration (s),${duration}\n`;
      const finalContent = csvHeader + csvRows + summary;

      const fileName = `LegRaise_Session_${new Date()
        .toISOString()
        .replace(/:/g, "-")}.csv`;
      const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;

      await RNFS.writeFile(filePath, finalContent, "utf8");

      Alert.alert(
        "Session Saved",
        `Data saved with ${sessionData.length} samples and ${repCount} leg raises.\n\nShare the file?`,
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
              } catch (err) {
                if (err.message !== "User did not share") {
                  console.log("Share error:", err);
                }
              }
            },
          },
          { text: "OK", style: "cancel" },
        ]
      );
    } catch (error) {
      console.error("Save error:", error);
      Alert.alert("Error", "Failed to save session: " + error.message);
    }
  };

  const goBack = () => navigation.navigate("Exercise", { device });
  
  const disconnect = () => {
    if (isRecording) {
      Alert.alert(
        "Recording in Progress",
        "Please stop the session before disconnecting.",
        [{ text: "OK" }]
      );
      return;
    }
    disconnectDevice(device);
    navigation.navigate("Scan");
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      <Animated.View
        style={[
          styles.wrapper,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Modern Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={goBack} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={disconnect} style={styles.disconnectButton}>
              <Text style={styles.disconnectIcon}>⏻</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.headerContent}>
            <View style={styles.exerciseIconContainer}>
              <Text style={styles.exerciseIcon}>🦵</Text>
            </View>
            <Text style={styles.exerciseTitle}>Leg Raise Tracker</Text>
            <Text style={styles.exerciseSubtitle}>Real-time motion tracking</Text>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Session Controls */}
          <View style={styles.controlsSection}>
            {!isRecording ? (
              <TouchableOpacity
                onPress={startSession}
                style={styles.startButton}
                activeOpacity={0.8}
              >
                <View style={styles.startButtonContent}>
                  <View style={styles.playIconContainer}>
                    <Text style={styles.playIcon}>▶</Text>
                  </View>
                  <Text style={styles.startButtonText}>Start Session</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.recordingControls}>
                <TouchableOpacity
                  onPress={stopSession}
                  style={styles.stopButton}
                  activeOpacity={0.8}
                >
                  <Animated.View
                    style={[
                      styles.recordingDot,
                      { transform: [{ scale: recordPulseAnim }] },
                    ]}
                  />
                  <Text style={styles.stopButtonText}>Stop & Save Session</Text>
                </TouchableOpacity>

                {/* Live Stats Grid */}
                <View style={styles.statsGrid}>
                  <View style={styles.statCard}>
                    <Text style={styles.statLabel}>SAMPLES</Text>
                    <Text style={styles.statValue}>{sessionData.length}</Text>
                    <View style={styles.statIndicator} />
                  </View>

                  <View style={[styles.statCard, styles.statCardGreen]}>
                    <Text style={styles.statLabel}>REPS</Text>
                    <Text style={[styles.statValue, styles.statValueGreen]}>
                      {repCount}
                    </Text>
                    <View style={[styles.statIndicator, styles.statIndicatorGreen]} />
                  </View>

                  <View style={[styles.statCard, styles.statCardPurple]}>
                    <Text style={styles.statLabel}>TIME</Text>
                    <Text style={[styles.statValue, styles.statValuePurple]}>
                      {sessionStartTime
                        ? Math.floor((new Date() - sessionStartTime) / 1000)
                        : 0}s
                    </Text>
                    <View style={[styles.statIndicator, styles.statIndicatorPurple]} />
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Knee Angle Display - Prominent */}
          <Animated.View
            style={[
              styles.kneeAngleCard,
              { transform: [{ scale: angleScaleAnim }] },
            ]}
          >
            <View style={styles.kneeAngleHeader}>
              <Text style={styles.kneeAngleLabel}>KNEE ANGLE</Text>
              <View style={styles.liveIndicator}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            </View>
            <Text style={styles.kneeAngleValue}>{kneeAngle.toFixed(1)}°</Text>
            <Text style={styles.kneeAngleFormula}>
              |Shin Pitch - Thigh Pitch|
            </Text>
            <View style={styles.angleProgress}>
              <View
                style={[
                  styles.angleProgressBar,
                  { width: `${Math.min((kneeAngle / 180) * 100, 100)}%` },
                ]}
              />
            </View>
          </Animated.View>

          {/* IMU Data Cards */}
          <View style={styles.imuSection}>
            <Text style={styles.sectionTitle}>Sensor Data</Text>
            <IMUCard title="IMU #1 (THIGH)" color="59,130,246" data={imuData.imu1} />
            <IMUCard title="IMU #2 (SHIN)" color="168,85,247" data={imuData.imu2} />
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  wrapper: {
    flex: 1,
  },
  header: {
    backgroundColor: "#1e293b",
    paddingTop: 16,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: "rgba(100, 116, 139, 0.2)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
  },
  backButtonText: {
    color: "#94a3b8",
    fontWeight: "600",
    fontSize: 15,
  },
  disconnectButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 1.5,
    borderColor: "rgba(239, 68, 68, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  disconnectIcon: {
    fontSize: 22,
    color: "#f87171",
  },
  headerContent: {
    alignItems: "center",
  },
  exerciseIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  exerciseIcon: {
    fontSize: 40,
  },
  exerciseTitle: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 4,
  },
  exerciseSubtitle: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "500",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 24,
  },
  controlsSection: {
    marginBottom: 24,
  },
  startButton: {
    backgroundColor: "#10b981",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#10b981",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  startButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  playIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  playIcon: {
    fontSize: 20,
    color: "#fff",
    marginLeft: 3,
  },
  startButtonText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },
  recordingControls: {
    gap: 16,
  },
  stopButton: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 2,
    borderColor: "#ef4444",
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#ef4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  recordingDot: {
    width: 14,
    height: 14,
    backgroundColor: "#ef4444",
    borderRadius: 7,
    marginRight: 12,
  },
  stopButtonText: {
    color: "#ef4444",
    fontSize: 17,
    fontWeight: "700",
  },
  statsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(59, 130, 246, 0.1)",
    borderWidth: 1.5,
    borderColor: "rgba(59, 130, 246, 0.3)",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  statCardGreen: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  statCardPurple: {
    backgroundColor: "rgba(168, 85, 247, 0.1)",
    borderColor: "rgba(168, 85, 247, 0.3)",
  },
  statLabel: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 8,
  },
  statValue: {
    color: "#60a5fa",
    fontSize: 24,
    fontWeight: "800",
    fontFamily: "monospace",
  },
  statValueGreen: {
    color: "#10b981",
  },
  statValuePurple: {
    color: "#a855f7",
  },
  statIndicator: {
    width: 30,
    height: 3,
    backgroundColor: "#60a5fa",
    borderRadius: 2,
    marginTop: 8,
  },
  statIndicatorGreen: {
    backgroundColor: "#10b981",
  },
  statIndicatorPurple: {
    backgroundColor: "#a855f7",
  },
  kneeAngleCard: {
    backgroundColor: "#1e293b",
    borderWidth: 2,
    borderColor: "#10b981",
    borderRadius: 24,
    padding: 28,
    marginBottom: 24,
    shadowColor: "#10b981",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  kneeAngleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  kneeAngleLabel: {
    color: "#34d399",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  liveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    backgroundColor: "#10b981",
    borderRadius: 3,
    marginRight: 6,
  },
  liveText: {
    color: "#10b981",
    fontSize: 10,
    fontWeight: "700",
  },
  kneeAngleValue: {
    color: "#10b981",
    fontSize: 64,
    fontWeight: "800",
    fontFamily: "monospace",
    textAlign: "center",
    marginBottom: 8,
  },
  kneeAngleFormula: {
    color: "#64748b",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 16,
  },
  angleProgress: {
    height: 6,
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    borderRadius: 3,
    overflow: "hidden",
  },
  angleProgressBar: {
    height: "100%",
    backgroundColor: "#10b981",
    borderRadius: 3,
  },
  imuSection: {
    gap: 12,
  },
  sectionTitle: {
    color: "#e2e8f0",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
});