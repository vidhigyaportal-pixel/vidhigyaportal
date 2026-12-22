interface Props {
  value: string;
  label: string;
}

const VidhigyaStat = ({ value, label }: Props) => (
  <div className="text-center">
    <div className="font-display text-3xl md:text-4xl font-extrabold text-vidhigya-orange">{value}</div>
    <div className="mt-1 text-xs md:text-sm font-medium text-vidhigya-mist">{label}</div>
  </div>
);

export default VidhigyaStat;
