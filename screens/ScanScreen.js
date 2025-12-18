// // src/screens/ScanScreen.js
// import React, { useState, useEffect } from "react";
// import {
//   View,
//   Text,
//   FlatList,
//   TouchableOpacity,
//   ActivityIndicator,
//   Animated,
// } from "react-native";
// import { startScanning } from "../services/bleService";
// import DeviceListItem from "../components/DeviceListItem";

// export default function ScanScreen({ navigation }) {
//   const [devices, setDevices] = useState([]);
//   const [isScanning, setIsScanning] = useState(false);
//   const pulseAnim = new Animated.Value(1);

//   // Pulse animation loop...

//   const scan = () => {
//     setDevices([]);
//     setIsScanning(true);
//     startScanning(
//       (device) => {
//         setDevices((prev) =>
//           prev.some((d) => d.id === device.id) ? prev : [...prev, device]
//         );
//       },
//       (err) => console.error(err)
//     );
//     setTimeout(() => setIsScanning(false), 8000);
//   };

//   useEffect(() => {
//     scan();
//   }, []);

//   return (
//     <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
//       {/* Header */}
//       {/* Scan button, scanning indicator */}
//       <FlatList
//         data={devices}
//         contentContainerStyle={{ padding: 16, paddingTop: 12 }}
//         keyExtractor={(item) => `${item.id}-${item.name || "unknown"}`}
//         renderItem={({ item }) => (
//           <DeviceListItem
//             device={item}
//             onPress={(device) => navigation.navigate("Exercise", { device })}
//           />
//         )}
//         ListEmptyComponent={
//           !isScanning ? (
//             <View
//               style={{
//                 alignItems: "center",
//                 justifyContent: "center",
//                 marginTop: 80,
//               }}
//             >
//               <View
//                 style={{
//                   width: 80,
//                   height: 80,
//                   backgroundColor: "#1e293b",
//                   borderRadius: 40,
//                   alignItems: "center",
//                   justifyContent: "center",
//                   marginBottom: 16,
//                 }}
//               >
//                 <Text style={{ fontSize: 36 }}>📡</Text>
//               </View>
//               <Text
//                 style={{ color: "#94a3b8", fontSize: 16, textAlign: "center" }}
//               >
//                 No devices found
//               </Text>
//               <Text
//                 style={{
//                   color: "#64748b",
//                   fontSize: 13,
//                   textAlign: "center",
//                   marginTop: 8,
//                   paddingHorizontal: 32,
//                 }}
//               >
//                 Make sure Bluetooth is enabled and your device is nearby
//               </Text>
//             </View>
//           ) : null
//         }
//       />
//     </View>
//   );
// }


// src/screens/ScanScreen.js
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  StyleSheet,
  StatusBar,
} from "react-native";
import { startScanning } from "../services/bleService";
import DeviceListItem from "../components/DeviceListItem";

export default function ScanScreen({ navigation }) {
  const [devices, setDevices] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    // Entrance animation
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

  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isScanning]);

  const scan = () => {
    setDevices([]);
    setIsScanning(true);
    startScanning(
      (device) => {
        setDevices((prev) =>
          prev.some((d) => d.id === device.id) ? prev : [...prev, device]
        );
      },
      (err) => console.error(err)
    );
    setTimeout(() => setIsScanning(false), 8000);
  };

  useEffect(() => {
    scan();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header Section */}
      <Animated.View
        style={[
          styles.header,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.headerTitle}>Discover Devices</Text>
            <Text style={styles.headerSubtitle}>
              {devices.length} {devices.length === 1 ? "device" : "devices"} found
            </Text>
          </View>
          
          {/* Scan Button */}
          <TouchableOpacity
            style={[styles.scanButton, isScanning && styles.scanButtonActive]}
            onPress={scan}
            disabled={isScanning}
            activeOpacity={0.8}
          >
            <Animated.View
              style={{
                transform: [{ scale: isScanning ? pulseAnim : 1 }],
              }}
            >
              {isScanning ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.scanButtonText}>🔍</Text>
              )}
            </Animated.View>
          </TouchableOpacity>
        </View>

        {/* Scanning Indicator Bar */}
        {isScanning && (
          <View style={styles.scanningBar}>
            <View style={styles.scanningDot} />
            <Text style={styles.scanningText}>Scanning for devices...</Text>
          </View>
        )}
      </Animated.View>

      {/* Device List */}
      <FlatList
        data={devices}
        contentContainerStyle={styles.listContent}
        keyExtractor={(item) => `${item.id}-${item.name || "unknown"}`}
        renderItem={({ item, index }) => (
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [
                {
                  translateY: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [50, 0],
                  }),
                },
              ],
            }}
          >
            <DeviceListItem
              device={item}
              onPress={(device) => navigation.navigate("Exercise", { device })}
            />
          </Animated.View>
        )}
        ListEmptyComponent={
          !isScanning ? (
            <Animated.View
              style={[
                styles.emptyState,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              <View style={styles.emptyIconContainer}>
                <Text style={styles.emptyIcon}>📡</Text>
                <View style={styles.emptyIconRing} />
                <View style={[styles.emptyIconRing, styles.emptyIconRingOuter]} />
              </View>
              
              <Text style={styles.emptyTitle}>No devices found</Text>
              <Text style={styles.emptyDescription}>
                Make sure Bluetooth is enabled and your{"\n"}
                device is nearby and in pairing mode
              </Text>
              
              <TouchableOpacity
                style={styles.retryButton}
                onPress={scan}
                activeOpacity={0.7}
              >
                <Text style={styles.retryButtonText}>↻ Scan Again</Text>
              </TouchableOpacity>
            </Animated.View>
          ) : (
            <View style={styles.scanningState}>
              <ActivityIndicator size="large" color="#3b82f6" />
              <Text style={styles.scanningStateText}>
                Searching for devices...
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  header: {
    backgroundColor: "#1e293b",
    paddingTop: 16,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#94a3b8",
    fontWeight: "500",
  },
  scanButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#3b82f6",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3b82f6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  scanButtonActive: {
    backgroundColor: "#2563eb",
  },
  scanButtonText: {
    fontSize: 24,
  },
  scanningBar: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  scanningDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#3b82f6",
    marginRight: 10,
  },
  scanningText: {
    fontSize: 13,
    color: "#3b82f6",
    fontWeight: "600",
  },
  listContent: {
    padding: 20,
    paddingTop: 24,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 100,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    position: "relative",
  },
  emptyIcon: {
    fontSize: 48,
    zIndex: 2,
  },
  emptyIconRing: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: "#334155",
    opacity: 0.5,
  },
  emptyIconRingOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    opacity: 0.3,
  },
  emptyTitle: {
    color: "#e2e8f0",
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
  },
  emptyDescription: {
    color: "#64748b",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 32,
    marginBottom: 32,
  },
  retryButton: {
    backgroundColor: "#334155",
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#475569",
  },
  retryButtonText: {
    color: "#e2e8f0",
    fontSize: 15,
    fontWeight: "600",
  },
  scanningState: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 120,
  },
  scanningStateText: {
    color: "#94a3b8",
    fontSize: 16,
    marginTop: 20,
    fontWeight: "500",
  },
});