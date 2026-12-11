import { useCallback, useRef, useState, useEffect } from 'react';

import { useScanNetwork } from '@/features/cameras/discover/api/scan-network';
import type { DiscoveredCamera } from '@/features/cameras/discover/components/discover-cameras';

export const useNetworkScanner = () => {
  const scanNetwork = useScanNetwork();

  const [devices, setDevices] = useState<DiscoveredCamera[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [scanLabel, setScanLabel] = useState('Idle');
  const [scanPercent, setScanPercent] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ipRange, setIpRange] = useState('192.168.1.1 – 255');
  const [isScanning, setIsScanning] = useState(false);
  const [connectDevice, setConnectDevice] = useState<DiscoveredCamera | null>(null);

  const scanTimer = useRef<number | null>(null);
  const elapsedTimer = useRef<number | null>(null);

  const clearScanTimers = useCallback(() => {
    if (scanTimer.current) window.clearInterval(scanTimer.current);
    if (elapsedTimer.current) window.clearInterval(elapsedTimer.current);
    scanTimer.current = null;
    elapsedTimer.current = null;
  }, []);

  useEffect(() => () => clearScanTimers(), [clearScanTimers]);

  const startScan = useCallback(() => {
    clearScanTimers();
    setIsScanning(true);
    setScanLabel('Scanning');
    setScanPercent(0);
    setFoundCount(0);
    setElapsedSec(0);
    setDevices([]);

    elapsedTimer.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    let pct = 0;
    scanTimer.current = window.setInterval(() => {
      pct = Math.min(pct + 10, 90);
      setScanPercent(pct);
    }, 200);

    scanNetwork.mutate(
      {},
      {
        onSuccess: (result) => {
          clearScanTimers();
          setDevices(result.devices);
          setFoundCount(result.devices.length);
          setIpRange(result.ipRange);
          setScanPercent(100);
          setScanLabel('Complete');
          setIsScanning(false);
        },
        onError: () => {
          clearScanTimers();
          setScanPercent(0);
          setScanLabel('Failed');
          setIsScanning(false);
        },
      },
    );
  }, [clearScanTimers, scanNetwork]);

  const toggleHidden = useCallback((id: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d)),
    );
  }, []);

  return {
    devices,
    showHidden,
    setShowHidden,
    scanLabel,
    scanPercent,
    foundCount,
    elapsedSec,
    ipRange,
    isScanning: isScanning || scanNetwork.isPending,
    connectDevice,
    setConnectDevice,
    startScan,
    toggleHidden,
  };
};
