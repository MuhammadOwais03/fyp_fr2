// src/components/IMUCard.js
import React from "react";
import { View, Text } from "react-native";

export default function IMUCard({ title, color, data }) {
  return (
    <View
      style={{
        backgroundColor: `rgba(${color}, 0.1)`,
        borderWidth: 2,
        borderColor: `rgba(${color}, 0.3)`,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
        <View style={{ width: 10, height: 10, backgroundColor: `rgb(${color})`, borderRadius: 5, marginRight: 8 }} />
        <Text style={{ color: `rgb(${color})`, fontSize: 16, fontWeight: "bold" }}>{title}</Text>
      </View>
      {["Yaw", "Pitch", "Roll"].map((axis, i) => (
        <View key={axis} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: "#94a3b8", fontSize: 14, fontWeight: "600" }}>{axis}:</Text>
          <Text style={{
            color: axis === "Pitch" ? "#10b981" : "#fff",
            fontSize: 24,
            fontWeight: "bold",
            fontFamily: "monospace",
          }}>
            {Object.values(data)[i].toFixed(1)}°
          </Text>
        </View>
      ))}
    </View>
  );
}