// // import BLEScreen from "./screens/BLEScreen";

// // export default function App() {
// //   return <BLEScreen />;
// // }


// // App.js
// import React from "react";
// import AppNavigator from "./navigation/AppNavigator";

// export default function App() {
//   return <AppNavigator />;
// }

// App.js
import React from "react";
import { View, StyleSheet, StatusBar, Platform } from "react-native";
import AppNavigator from "./navigation/AppNavigator";

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="#0a0f1e" 
        translucent={false}
      />
      <View style={styles.appWrapper}>
        <AppNavigator />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0f1e",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  appWrapper: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
});