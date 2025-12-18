// src/navigation/AppNavigator.js
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import ScanScreen from "../screens/ScanScreen";
import ExerciseSelectionScreen from "../screens/ExerciseSelectionScreen";
import LegRaiseDashboardScreen from "../screens/LegRaiseDashboardScreen";

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Scan" component={ScanScreen} />
        <Stack.Screen name="Exercise" component={ExerciseSelectionScreen} />
        <Stack.Screen name="Dashboard" component={LegRaiseDashboardScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}