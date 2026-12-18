import React, { useEffect, useState } from "react";
import { View, Text, Image, TouchableOpacity, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Play } from "lucide-react-native";

interface LinkMeta {
  title?: string;
  description?: string;
  image?: string;
  publisher?: string;
}

const memoryPreviewCache: Record<string, LinkMeta | null> = {};
const inflightRequests: Record<string, Promise<LinkMeta | null>> = {};

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function fetchLinkMetadata(url: string): Promise<LinkMeta | null> {
  if (url in memoryPreviewCache) return memoryPreviewCache[url];
  if (url in inflightRequests) return inflightRequests[url];

  const promise = (async (): Promise<LinkMeta | null> => {
    try {
      const storageKey = `@ala_link_preview_v1_${url}`;
      const cached = await AsyncStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.title || parsed.description || parsed.image)) {
          memoryPreviewCache[url] = parsed;
          return parsed;
        }
      }
    } catch {}

    let result: LinkMeta | null = null;
    try {
      const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
      if (res.ok) {
        const json = await res.json();
        const d = json?.data;
        if (d && (d.title || d.description || d.image?.url)) {
          result = {
            title: d.title || undefined,
            description: d.description || undefined,
            image: d.image?.url || d.logo?.url || undefined,
            publisher: d.publisher || getDomain(url),
          };
        }
      }
    } catch {}

    if (!result && /(youtube\.com|youtu\.be)/i.test(url)) {
      try {
        const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`);
        if (res.ok) {
          const d = await res.json();
          if (d?.title) {
            result = {
              title: d.title,
              description: d.author_name ? `By ${d.author_name}` : undefined,
              image: d.thumbnail_url || undefined,
              publisher: "YouTube",
            };
          }
        }
      } catch {}
    }

    memoryPreviewCache[url] = result;
    if (result) {
      AsyncStorage.setItem(`@ala_link_preview_v1_${url}`, JSON.stringify(result)).catch(() => {});
    }
    delete inflightRequests[url];
    return result;
  })();

  inflightRequests[url] = promise;
  return promise;
}

export default function LinkPreviewCard({
  url,
  isMe,
  isAmoled,
  borderRadius = 13,
}: {
  url: string;
  isMe: boolean;
  isAmoled?: boolean;
  borderRadius?: number;
}) {
  const [meta, setMeta] = useState<LinkMeta | null>(() =>
    url in memoryPreviewCache ? memoryPreviewCache[url] : null
  );

  useEffect(() => {
    let active = true;
    fetchLinkMetadata(url).then((res) => {
      if (active && res) setMeta(res);
    });
    return () => {
      active = false;
    };
  }, [url]);

  const domain = getDomain(url);
  const isVideo = /(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com)/i.test(url);
  const openUrl = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  if (!meta?.title && !meta?.description && !meta?.image) {
    return null;
  }

  return (
    <TouchableOpacity
      style={{
        width: "100%",
        minWidth: 245,
        borderRadius,
        overflow: "hidden",
        backgroundColor: isAmoled
          ? "rgba(255,255,255,0.08)"
          : isMe
            ? "rgba(0,0,0,0.2)"
            : "rgba(0,0,0,0.2)",
        marginBottom: 5,
      }}
      onPress={openUrl}
      activeOpacity={0.85}
    >
      {meta?.image ? (
        <View style={{ width: "100%", aspectRatio: 16 / 9, position: "relative", backgroundColor: "rgba(0,0,0,0.25)" }}>
          <Image
            source={{ uri: meta.image }}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
          {isVideo && (
            <View
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                marginTop: -21,
                marginLeft: -21,
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: "rgba(0,0,0,0.58)",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Play size={18} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
            </View>
          )}
        </View>
      ) : null}
      <View style={{ paddingHorizontal: 10, paddingVertical: 8, gap: 3 }}>
        {meta?.title ? (
          <Text
            style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700", lineHeight: 18 }}
            numberOfLines={2}
          >
            {meta.title}
          </Text>
        ) : null}
        {meta?.description ? (
          <Text
            style={{ color: "rgba(255,255,255,0.74)", fontSize: 11.5, lineHeight: 15.5 }}
            numberOfLines={2}
          >
            {meta.description}
          </Text>
        ) : null}
        <Text
          style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, fontWeight: "500", marginTop: 1 }}
          numberOfLines={1}
        >
          {domain}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
