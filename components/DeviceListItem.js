// src/components/DeviceListItem.js
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";

export default function DeviceListItem({ device, onPress }) {
  return (
    <TouchableOpacity
      style={{
        backgroundColor: "#1e293b",
        borderWidth: 1,
        borderColor: "#334155",
        padding: 18,
        borderRadius: 16,
        marginBottom: 12,
      }}
      onPress={() => onPress(device)}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: "#fff", fontSize: 17, fontWeight: "bold" }}>
            {device.name}
          </Text>
          <Text style={{ color: "#64748b", fontSize: 11, fontFamily: "monospace" }}>
            {device.id}
          </Text>
        </View>
        <View style={{ backgroundColor: "rgba(59,130,246,0.2)", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 }}>
          <Text style={{ color: "#60a5fa", fontWeight: "600" }}>Connect</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}