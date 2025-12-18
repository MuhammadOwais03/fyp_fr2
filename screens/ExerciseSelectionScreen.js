// src/screens/ExerciseSelectionScreen.js
import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  Animated,
  ScrollView,
} from "react-native";

export default function ExerciseSelectionScreen({ route, navigation }) {
  const device = route.params?.device;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Redirect to Scan if no device
  useEffect(() => {
    if (!device) {
      navigation.replace("Scan");
    }
  }, [device, navigation]);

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

    // Pulse animation for connected indicator
    Animated.loop(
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
    ).start();
  }, []);

  const handleDisconnect = () => {
    // Navigate back to Scan and clear navigation stack
    navigation.navigate("Scan");
  };

  const startLegRaise = () => {
    navigation.navigate("Dashboard", { device });
  };

  // Show loading state while checking device
  if (!device) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: "#94a3b8", fontSize: 16 }}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Modern Header */}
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
          <View style={styles.deviceInfo}>
            {/* Connected Status with Pulse */}
            <View style={styles.statusContainer}>
              <Animated.View
                style={[
                  styles.statusDot,
                  { transform: [{ scale: pulseAnim }] },
                ]}
              />
              <View style={styles.statusDotStatic} />
              <Text style={styles.statusText}>CONNECTED</Text>
            </View>

            {/* Device Name & ID */}
            <Text style={styles.deviceName}>
              {device.name || "Unknown Device"}
            </Text>
            <View style={styles.deviceIdContainer}>
              <Text style={styles.deviceIdLabel}>ID:</Text>
              <Text style={styles.deviceId} numberOfLines={1}>
                {device.id}
              </Text>
            </View>
          </View>

          {/* Disconnect Button */}
          <TouchableOpacity
            onPress={handleDisconnect}
            style={styles.disconnectButton}
            activeOpacity={0.7}
          >
            <Text style={styles.disconnectIcon}>⏻</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Content Area */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          {/* Title Section */}
          <View style={styles.titleSection}>
            <Text style={styles.title}>Choose Your Exercise</Text>
            <Text style={styles.subtitle}>
              Select a workout to begin tracking your progress
            </Text>
          </View>

          {/* Exercise Cards Grid */}
          <View style={styles.exerciseGrid}>
            {/* Leg Raise Card - Active */}
            <TouchableOpacity
              onPress={startLegRaise}
              style={styles.exerciseCard}
              activeOpacity={0.85}
            >
              <View style={styles.cardGradientOverlay} />
              <View style={styles.cardContent}>
                {/* <View style={styles.exerciseIconContainer}>
                  <Text style={styles.exerciseIcon}>🦵</Text>
                </View> */}
                <Text style={styles.exerciseTitle}>Leg Raise</Text>
                <Text style={styles.exerciseDescription}>
                  Track knee flexion angle and count controlled repetitions
                </Text>
                
                <View style={styles.cardFooter}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>● Active</Text>
                  </View>
                  <Text style={styles.startText}>Start →</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Coming Soon Cards */}
            <View style={[styles.exerciseCard, styles.exerciseCardDisabled]}>
              <View style={styles.cardContent}>
                {/* <View style={[styles.exerciseIconContainer, styles.iconDisabled]}>
                  <Text style={styles.exerciseIcon}>💪</Text>
                </View> */}
                <Text style={[styles.exerciseTitle, styles.textDisabled]}>
                  Bicep Curl
                </Text>
                <Text style={[styles.exerciseDescription, styles.textDisabled]}>
                  Monitor arm flexion and extension during curls
                </Text>
                
                <View style={styles.cardFooter}>
                  <View style={[styles.badge, styles.badgeDisabled]}>
                    <Text style={styles.badgeTextDisabled}>Coming Soon</Text>
                  </View>
                </View>
              </View>
              <View style={styles.lockedOverlay}>
                <Text style={styles.lockIcon}>🔒</Text>
              </View>
            </View>

            <View style={[styles.exerciseCard, styles.exerciseCardDisabled]}>
              <View style={styles.cardContent}>
                {/* <View style={[styles.exerciseIconContainer, styles.iconDisabled]}>
                  <Text style={styles.exerciseIcon}>🏃</Text>
                </View> */}
                <Text style={[styles.exerciseTitle, styles.textDisabled]}>
                  Squat
                </Text>
                <Text style={[styles.exerciseDescription, styles.textDisabled]}>
                  Track depth and form during squats
                </Text>
                
                <View style={styles.cardFooter}>
                  <View style={[styles.badge, styles.badgeDisabled]}>
                    <Text style={styles.badgeTextDisabled}>Coming Soon</Text>
                  </View>
                </View>
              </View>
              <View style={styles.lockedOverlay}>
                <Text style={styles.lockIcon}>🔒</Text>
              </View>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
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
  headerContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  deviceInfo: {
    flex: 1,
    paddingRight: 16,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    position: "relative",
  },
  statusDot: {
    width: 10,
    height: 10,
    backgroundColor: "#10b981",
    borderRadius: 5,
    position: "absolute",
    opacity: 0.6,
  },
  statusDotStatic: {
    width: 10,
    height: 10,
    backgroundColor: "#10b981",
    borderRadius: 5,
    marginRight: 10,
  },
  statusText: {
    color: "#34d399",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  deviceName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  deviceIdContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  deviceIdLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: "600",
    marginRight: 6,
  },
  deviceId: {
    color: "#94a3b8",
    fontSize: 11,
    fontFamily: "monospace",
    maxWidth: 150,
  },
  disconnectButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 1.5,
    borderColor: "rgba(239, 68, 68, 0.4)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#ef4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  disconnectIcon: {
    fontSize: 24,
    color: "#f87171",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 32,
  },
  titleSection: {
    marginBottom: 32,
  },
  title: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 15,
    lineHeight: 22,
  },
  exerciseGrid: {
    gap: 20,
  },
  exerciseCard: {
    backgroundColor: "#1e293b",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#3b82f6",
    shadowColor: "#3b82f6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    position: "relative",
  },
  exerciseCardDisabled: {
    borderColor: "#334155",
    shadowColor: "transparent",
    opacity: 0.6,
  },
  cardGradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: "rgba(59, 130, 246, 0.08)",
  },
  cardContent: {
    padding: 24,
  },
  exerciseIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(59, 130, 246, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    borderWidth: 2,
    borderColor: "rgba(59, 130, 246, 0.3)",
  },
  iconDisabled: {
    backgroundColor: "rgba(100, 116, 139, 0.1)",
    borderColor: "rgba(100, 116, 139, 0.2)",
  },
  exerciseIcon: {
    fontSize: 40,
  },
  exerciseTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 10,
  },
  exerciseDescription: {
    color: "#94a3b8",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  textDisabled: {
    color: "#64748b",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    backgroundColor: "rgba(59, 130, 246, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.3)",
  },
  badgeText: {
    color: "#60a5fa",
    fontSize: 12,
    fontWeight: "700",
  },
  badgeDisabled: {
    backgroundColor: "rgba(100, 116, 139, 0.15)",
    borderColor: "rgba(100, 116, 139, 0.2)",
  },
  badgeTextDisabled: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "600",
  },
  startText: {
    color: "#60a5fa",
    fontSize: 16,
    fontWeight: "700",
  },
  lockedOverlay: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  lockIcon: {
    fontSize: 20,
  },
});