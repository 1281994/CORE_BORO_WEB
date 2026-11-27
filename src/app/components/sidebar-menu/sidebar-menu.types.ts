export type SidebarOption = {
  label: string;
  badge?: number;
};

export type SidebarSection = {
  label: string;
  options: SidebarOption[];
};

export type SidebarOptionSelection = {
  option: string;
  section: string;
};
