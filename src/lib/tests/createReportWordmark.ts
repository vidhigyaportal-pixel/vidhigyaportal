export function createReportWordmark(): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 640;

  const context = canvas.getContext("2d");
  if (!context) return null;

  context.fillStyle = "#000000";
  context.font = "bold 116px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("Vidhigya", 320, 320, 600);

  return canvas.toDataURL("image/png");
}
