import { get } from "./ApiService";
import { StoriesResponse, Story } from "@/types/story";

const mainRoute = "/api/news/stories";

export type StoriesQuery = {
  category?: string;
  q?: string;
  page?: number;
};

const isStory = (value: any): value is Story =>
  !!value
  && typeof value.id === 'string'
  && typeof value.title === 'string'
  && Array.isArray(value.articles);

/** Lists stories. Returns null when the endpoint fails or is not there yet. */
export const stories = async (query: StoriesQuery = {}): Promise<StoriesResponse | null> => {
  try {
    const params: {[key: string]: string | number} = {};
    if (query.category && query.category !== 'top') params.category = query.category;
    if (query.q) params.q = query.q;
    if (query.page && query.page > 1) params.page = query.page;
    const response = await get(mainRoute, params);
    const body = response?.data;
    if (response.status === 200 && Array.isArray(body?.data)) {
      return {
        data: body.data.filter(isStory),
        page: Number(body.page) || 1,
        hasMore: !!body.hasMore,
        updatedAt: body.updatedAt || new Date().toISOString(),
      };
    }
  } catch (e: any) {
    // Do Nothing
  }

  return null;
};

/** Reads one story. Returns null when it fails or the endpoint is missing. */
export const story = async (id: string): Promise<Story | null> => {
  try {
    const response = await get(`${mainRoute}/${encodeURIComponent(id)}`);
    if (response.status === 200 && isStory(response.data?.data)) {
      return response.data.data;
    }
  } catch (e: any) {
    // Do Nothing
  }

  return null;
};
