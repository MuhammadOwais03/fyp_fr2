// src/services/bleService.js
import { BleManager } from "react-native-ble-plx";
import { Buffer } from "buffer";
import { SERVICE_UUID, CHAR_UUID } from "../constants";

export const bleManager = new BleManager();

let subscription = null;

export const startScanning = (onDeviceFound, onError) => {
  bleManager.startDeviceScan(null, null, (error, device) => {
    if (error) {
      onError?.(error);
      return;
    }
    if (device?.name) {
      onDeviceFound(device);
    }
  });

  setTimeout(() => bleManager.stopDeviceScan(), 8000);
};

export const connectAndSetup = async (device, onData) => {
  const connected = await device.connect();
  await connected.discoverAllServicesAndCharacteristics();
  await connected.requestMTU(185);

  if (subscription) subscription.remove();

  subscription = connected.monitorCharacteristicForService(
    SERVICE_UUID,
    CHAR_UUID,
    (error, characteristic) => {
      if (error || !characteristic?.value) return;

      const bytes = Buffer.from(characteristic.value, "base64");
      if (bytes.length !== 12) return;

      const values = [];
      for (let i = 0; i < 12; i += 2) {
        let v = bytes[i] | (bytes[i + 1] << 8);
        if (v > 32767) v -= 65536;
        values.push(v / 10);
      }

      const imuData = {
        imu1: { yaw: values[0], pitch: values[2], roll: values[1] },
        imu2: { yaw: values[3], pitch: values[5], roll: values[4] },
      };

      onData(imuData, values); // raw values for rep detection
    }
  );

  return connected;
};

export const disconnectDevice = async (device) => {
  if (subscription) {
    subscription.remove();
    subscription = null;
  }
  if (device) await device.cancelConnection();
};