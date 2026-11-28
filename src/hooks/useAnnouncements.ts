import { create } from "zustand";
import api from "@/services/api";

export type AnnouncementBarStyle = "charcoal" | "violet" | "gold" | "sage";

export interface StoreAnnouncement {
  id: number;
  message: string;
  link_url: string | null;
  coupon_code: string | null;
  display_order: number;
}

interface AnnouncementStore {
  announcements: StoreAnnouncement[];
  barStyle: AnnouncementBarStyle;
  loaded: boolean;
  fetchAnnouncements: () => Promise<void>;
}

export const useAnnouncements = create<AnnouncementStore>((set, get) => ({
  announcements: [],
  barStyle: "charcoal",
  loaded: false,
  fetchAnnouncements: async () => {
    if (get().loaded) return;
    set({ loaded: true });
    try {
      const res = await api.get<{
        data: { items: StoreAnnouncement[]; bar_style: AnnouncementBarStyle } | StoreAnnouncement[];
      }>("/announcements");
      const data = res.data?.data;
      if (Array.isArray(data)) {
        set({ announcements: data, barStyle: "charcoal" });
      } else {
        set({
          announcements: data?.items || [],
          barStyle: data?.bar_style || "charcoal",
        });
      }
    } catch {
      set({ announcements: [] });
    }
  },
}));
