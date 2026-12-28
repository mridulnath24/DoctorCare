/// <reference types="vite/client" />
import type { DoctorCareBridgeAPI } from '../preload';

declare global {
  interface Window {
    doctorCareAPI?: DoctorCareBridgeAPI;
  }
}

export {};
