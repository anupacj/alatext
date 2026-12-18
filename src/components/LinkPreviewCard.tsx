import React, { useEffect, useState } from "react";
import { View, Text, Image, TouchableOpacity, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ExternalLink, Globe } from "lucide-react-native";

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
  hasReplyQuote,
}: {
  url: string;
  isMe: boolean;
  isAmoled?: boolean;
  hasReplyQuote?: boolean;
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

  const domain = meta?.publisher || getDomain(url);
  const openUrl = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <TouchableOpacity
      style={[
        {
          marginTop: 6,
          borderRadius: 12,
          overflow: "hidden",
          backgroundColor: isAmoled
            ? "rgba(255,255,255,0.08)"
            : isMe
              ? "rgba(0,0,0,0.2)"
              : "rgba(0,0,0,0.18)",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
          maxWidth: 270,
        },
        hasReplyQuote && { marginHorizontal: 6 },
      ]}
      onPress={openUrl}
      activeOpacity={0.82}
    >
      {meta?.image ? (
        <Image
          source={{ uri: meta.image }}
          style={{ width: "100%", height: 122, backgroundColor: "rgba(0,0,0,0.25)" }}
          resizeMode="cover"
        />
      ) : null}
      <View style={{ paddingHorizontal: 10, paddingVertical: 8, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Globe size={11} color="rgba(255,255,255,0.58)" />
          <Text
            style={{ color: "rgba(255,255,255,0.62)", fontSize: 10.5, fontWeight: "600", flex: 1 }}
            numberOfLines={1}
          >
            {domain}
          </Text>
          <ExternalLink size={11} color="#38bdf8" />
        </View>
        {meta?.title ? (
          <Text
            style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "700", lineHeight: 16 }}
            numberOfLines={2}
          >
            {meta.title}
          </Text>
        ) : null}
        {meta?.description ? (
          <Text
            style={{ color: "rgba(255,255,255,0.72)", fontSize: 11, lineHeight: 15 }}
            numberOfLines={2}
          >
            {meta.description}
          </Text>
        ) : !meta?.title ? (
          <Text
            style={{ color: "#38bdf8", fontSize: 12, fontWeight: "600", textDecorationLine: "underline" }}
            numberOfLines={1}
          >
            {url}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}
