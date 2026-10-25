/** IDs von Reiter und zugehörigem Bereich (`Tabs`, `TabPanel`); `base` macht sie auf der Seite eindeutig. */
export function tabIds(base: string, id: string): { tab: string; panel: string } {
  return { tab: `${base}-tab-${id}`, panel: `${base}-panel-${id}` };
}
