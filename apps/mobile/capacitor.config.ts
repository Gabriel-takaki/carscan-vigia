import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.carscan.vigia',
  appName: 'CarScan VIGIA',
  webDir: 'dist',
  backgroundColor: '#f5f7f6',
  loggingBehavior: 'none',
  plugins: {
    CapacitorSQLite: { iosDatabaseLocation: 'Library/Vigia' },
  },
  ios: {
    contentInset: 'never',
    scrollEnabled: true,
  },
}

export default config
