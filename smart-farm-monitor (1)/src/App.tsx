import React, { useEffect, useState } from 'react';
import { ref, onValue } from 'firebase/database';
import { database } from './firebase';
import { 
  Droplets, 
  Thermometer, 
  CloudRain, 
  Sprout, 
  AlertTriangle, 
  Bell, 
  BellOff,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
// Capacitor imports
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface FarmData {
  soilMoisture: number;
  temperature: number;
  humidity: number;
  lastUpdate?: number;
}

export default function App() {
  const [data, setData] = useState<FarmData>({
    soilMoisture: 0,
    temperature: 0,
    humidity: 0
  });
  const [loading, setLoading] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [alertActive, setAlertActive] = useState(false);
  const [lastNotificationTime, setLastNotificationTime] = useState(0);
  const alertActiveRef = React.useRef(false);

  useEffect(() => {
    // Initialize Notifications
    const initNotifications = async () => {
      if (Capacitor.isNativePlatform()) {
        const permission = await LocalNotifications.requestPermissions();
        setNotificationsEnabled(permission.display === 'granted');
      } else if ('Notification' in window) {
        setNotificationsEnabled(Notification.permission === 'granted');
      }
    };
    initNotifications();

    const sensorRef = ref(database, '/'); 
    const unsubscribe = onValue(sensorRef, (snapshot) => {
      const val = snapshot.val();
      
      if (val) {
        const findValue = (obj: any, keys: string[]): number => {
          if (!obj || typeof obj !== 'object') return 0;
          for (const key of Object.keys(obj)) {
            const lowerKey = key.toLowerCase();
            if (keys.some(k => lowerKey === k.toLowerCase() || (lowerKey.includes(k.toLowerCase()) && lowerKey.length < k.length + 3))) {
              const v = Number(obj[key]);
              return isNaN(v) ? 0 : v;
            }
          }
          for (const key of Object.keys(obj)) {
            if (typeof obj[key] === 'object' && obj[key] !== null) {
              const found = findValue(obj[key], keys);
              if (found !== 0) return found;
            }
          }
          return 0;
        };

        const newData = {
          soilMoisture: findValue(val, ['soilMoisture', 'moisture', 'soil']),
          temperature: findValue(val, ['temperature', 'temp', 't']),
          humidity: findValue(val, ['humidity', 'hum', 'h']),
          lastUpdate: Date.now()
        };
        
        setData(newData);
        
        // --- IMPROVED ALERT LOGIC ---
        const isCurrentlyLow = newData.soilMoisture < 30;
        
        if (isCurrentlyLow) {
          setAlertActive(true);
          const now = Date.now();
          
          // Trigger if:
          // 1. It just dropped below 30 (Transition)
          // 2. OR it's been more than 60 seconds since last notification (Reminder)
          if (notificationsEnabled && (!alertActiveRef.current || (now - lastNotificationTime > 60000))) {
            sendNotification(
              "⚠️ Smart Farm Alert!", 
              `Moisture is CRITICAL (${newData.soilMoisture}%). Please water your plants!`
            );
            setLastNotificationTime(now);
          }
          alertActiveRef.current = true;
        } else {
          setAlertActive(false);
          alertActiveRef.current = false;
        }
      }
      setLoading(false);
    }, (error) => {
      console.error("Firebase Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [notificationsEnabled, lastNotificationTime]);

  const requestPermission = async () => {
    if (Capacitor.isNativePlatform()) {
      const permission = await LocalNotifications.requestPermissions();
      setNotificationsEnabled(permission.display === 'granted');
    } else if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationsEnabled(permission === 'granted');
    }
  };

  const sendNotification = async (title: string, body: string) => {
    if (Capacitor.isNativePlatform()) {
      // Native Mobile Notification
      await LocalNotifications.schedule({
        notifications: [
          {
            title: title,
            body: body,
            id: 1,
            schedule: { at: new Date(Date.now() + 1000) },
            sound: 'default',
            attachments: [],
            actionTypeId: "",
            extra: null
          }
        ]
      });
    } else if (Notification.permission === 'granted') {
      // Web Browser Notification
      new Notification(title, { body, icon: '/favicon.ico' });
    }
  };

  const getMoistureColor = (val: number) => {
    if (val < 30) return 'bg-red-500';
    if (val < 70) return 'bg-green-500';
    return 'bg-blue-500';
  };

  const getTempColor = (val: number) => {
    if (val < 15) return 'bg-blue-400';
    if (val < 30) return 'bg-green-500';
    return 'bg-orange-500';
  };

  const getHumidityColor = (val: number) => {
    if (val < 40) return 'bg-yellow-500';
    if (val < 70) return 'bg-green-500';
    return 'bg-blue-600';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-emerald-50 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        >
          <RefreshCw className="w-12 h-12 text-emerald-600" />
        </motion.div>
      </div>
    );
  }

  const hasNoData = !data.lastUpdate && data.soilMoisture === 0 && data.temperature === 0;

  return (
    <div className="min-h-screen bg-emerald-50 text-emerald-900 font-sans p-4 md:p-8">
      {/* Header */}
      <header className="max-w-4xl mx-auto flex justify-between items-center mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-600 p-2 rounded-xl shadow-lg shadow-emerald-200">
            <Sprout className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Smart Farm</h1>
            <p className="text-sm text-emerald-600 font-medium">Real-time Monitoring</p>
          </div>
        </div>
        
        <button 
          onClick={requestPermission}
          className={cn(
            "p-3 rounded-full transition-all shadow-md",
            notificationsEnabled ? "bg-emerald-100 text-emerald-600" : "bg-white text-gray-400 hover:text-emerald-600"
          )}
        >
          {notificationsEnabled ? <Bell className="w-6 h-6" /> : <BellOff className="w-6 h-6" />}
        </button>
      </header>

      <main className="max-w-4xl mx-auto space-y-6">
        {hasNoData && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-xl shadow-sm">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600" />
              <p className="text-sm text-yellow-700 font-medium">
                No data received from Firebase yet. Please check if your ESP32 is sending data to the correct path.
              </p>
            </div>
          </div>
        )}
        {/* Alert Banner */}
        <AnimatePresence>
          {alertActive && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl flex items-center gap-4 shadow-sm"
            >
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
              <div>
                <h3 className="font-bold text-red-800">Critical: Low Moisture</h3>
                <p className="text-sm text-red-600">Soil moisture is below 30%. Please water your plants.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Soil Moisture Card */}
          <div className={cn(alertActive && "animate-pulse")}>
            <StatCard 
              title="Soil Moisture" 
              value={data.soilMoisture} 
              unit="%" 
              icon={<Droplets className="w-6 h-6" />}
              colorClass={getMoistureColor(data.soilMoisture)}
              description={data.soilMoisture < 30 ? "Dry" : data.soilMoisture < 70 ? "Optimal" : "Wet"}
            />
          </div>

          {/* Temperature Card */}
          <StatCard 
            title="Temperature" 
            value={data.temperature} 
            unit="°C" 
            icon={<Thermometer className="w-6 h-6" />}
            colorClass={getTempColor(data.temperature)}
            description={data.temperature < 15 ? "Cool" : data.temperature < 30 ? "Warm" : "Hot"}
          />

          {/* Humidity Card */}
          <StatCard 
            title="Humidity" 
            value={data.humidity} 
            unit="%" 
            icon={<CloudRain className="w-6 h-6" />}
            colorClass={getHumidityColor(data.humidity)}
            description={data.humidity < 40 ? "Low" : data.humidity < 70 ? "Optimal" : "High"}
          />
        </div>

        {/* System Info */}
        <div className="bg-white/50 backdrop-blur-sm rounded-3xl p-6 border border-emerald-100 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-emerald-700">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-sm font-medium">System Online</span>
            </div>
            <button 
              onClick={() => setAlertActive(!alertActive)}
              className="text-[10px] px-2 py-1 bg-emerald-100 text-emerald-600 rounded-md hover:bg-emerald-200 transition-colors"
            >
              Test Alert UI
            </button>
          </div>
          <p className="text-xs text-emerald-500">
            Last updated: {data.lastUpdate ? new Date(data.lastUpdate).toLocaleTimeString() : 'Never'}
          </p>
        </div>
      </main>

      <footer className="mt-12 text-center text-emerald-400 text-sm">
        <p>© 2026 Smart Farm Monitor • com.farm.myfarm</p>
      </footer>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  unit: string;
  icon: React.ReactNode;
  colorClass: string;
  description: string;
}

function StatCard({ title, value, unit, icon, colorClass, description }: StatCardProps) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white rounded-[2.5rem] p-8 shadow-xl shadow-emerald-100/50 border border-emerald-50 relative overflow-hidden"
    >
      <div className="flex justify-between items-start mb-6">
        <div className="bg-emerald-50 p-3 rounded-2xl text-emerald-600">
          {icon}
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">{title}</span>
      </div>

      <div className="flex items-baseline gap-1 mb-6">
        <motion.span 
          key={value}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-5xl font-black text-emerald-900"
        >
          {value}
        </motion.span>
        <span className="text-xl font-bold text-emerald-400">{unit}</span>
      </div>

      {/* Progress Bar */}
      <div className="space-y-3">
        <div className="h-3 bg-emerald-50 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
            className={cn("h-full rounded-full transition-colors duration-500", colorClass)}
          />
        </div>
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold text-emerald-600">{description}</span>
          <span className="text-[10px] font-bold text-emerald-200 uppercase tracking-tighter">Live Sensor</span>
        </div>
      </div>
    </motion.div>
  );
}
