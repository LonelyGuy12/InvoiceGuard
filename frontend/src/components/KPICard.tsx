import { motion } from "framer-motion";

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: "blue" | "green" | "red" | "yellow";
  index?: number;
}

const accentMap = {
  blue: "from-blue-500/20 to-blue-600/20 border-blue-500/30",
  green: "from-green-500/20 to-green-600/20 border-green-500/30",
  red: "from-red-500/20 to-red-600/20 border-red-500/30",
  yellow: "from-yellow-500/20 to-yellow-600/20 border-yellow-500/30",
};

export default function KPICard({ title, value, subtitle, icon, accent = "blue", index = 0 }: KPICardProps) {
  const colors = accentMap[accent];
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1, ease: "easeOut" }}
      whileHover={{ scale: 1.03, y: -4 }}
      className="card p-6 flex items-start gap-4 cursor-default"
    >
      <motion.div
        whileHover={{ rotate: 5, scale: 1.1 }}
        transition={{ type: "spring", stiffness: 300 }}
        className={`p-3 rounded-xl border bg-gradient-to-br ${colors} flex-shrink-0`}
      >
        {icon}
      </motion.div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-white/50 uppercase tracking-wider font-semibold">{title}</p>
        <motion.p
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.3, delay: index * 0.1 + 0.2 }}
          className="text-3xl font-bold text-white mt-2 tabular-nums"
        >
          {value}
        </motion.p>
        {subtitle && <p className="text-xs text-white/40 mt-2">{subtitle}</p>}
      </div>
    </motion.div>
  );
}
