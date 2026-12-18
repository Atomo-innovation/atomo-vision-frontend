import { Car, Flame, HardHat, Package, ScanFace, User } from 'lucide-react';
import React from 'react';

const CustomPersonIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <User {...props} className={`text-indigo-500 ${props.className || ''}`} />
);

const CustomFireIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <Flame {...props} className={`text-amber-500 ${props.className || ''}`} />
);

const CustomFaceIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <ScanFace {...props} className={`text-blue-500 ${props.className || ''}`} />
);

const CustomSafetyIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <HardHat {...props} className={`text-emerald-500 ${props.className || ''}`} />
);

const CustomVehicleIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <Car {...props} className={`text-cyan-500 ${props.className || ''}`} />
);

const DefaultIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <Package {...props} className={`text-slate-500 ${props.className || ''}`} />
);

export const getModelIcon = (name: string) => {
  if (!name) return DefaultIcon;
  const lowerName = name.toLowerCase();
  if (lowerName.includes('person') || lowerName.includes('people'))
    return CustomPersonIcon;
  if (lowerName.includes('fire') || lowerName.includes('smoke'))
    return CustomFireIcon;
  if (lowerName.includes('face')) return CustomFaceIcon;
  if (
    lowerName.includes('safety') ||
    lowerName.includes('ppe') ||
    lowerName.includes('hard hat')
  )
    return CustomSafetyIcon;
  if (
    lowerName.includes('vehicle') ||
    lowerName.includes('car') ||
    lowerName.includes('plate') ||
    lowerName.includes('anpr') ||
    lowerName.includes('traffic')
  )
    return CustomVehicleIcon;
  return DefaultIcon;
};
