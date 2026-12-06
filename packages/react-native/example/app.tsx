import {
  getOfficialFrame,
  PALETTE_PRESETS,
  QRCode,
  type QRCodeHandle,
  type QRCodeProps,
} from "@qrdx/react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LOGO } from "./logo";

const VALUE = "https://qrdx.dev";

const wifiCard = getOfficialFrame("wifi-card");

const STYLES: { name: string; design: Omit<QRCodeProps, "value"> }[] = [
  { name: "Default", design: {} },
  {
    name: "Gradient",
    design: {
      bodyPattern: "rounded",
      cornerEyePattern: "leaf",
      cornerEyeDotPattern: "leaf",
      fgColor: {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#155dfc", offset: 0 },
          { color: "#9333ea", offset: 100 },
        ],
      },
    },
  },
  {
    name: "Logo",
    design: {
      bodyPattern: "classy-rounded",
      cornerEyePattern: "rounded",
      cornerEyeDotPattern: "rounded",
      fgColor: "#0f172a",
      logo: LOGO,
      logoOptions: { shape: "circle", size: 0.24 },
    },
  },
  {
    name: "Frame",
    design: {
      bodyPattern: "square",
      cornerEyePattern: "square",
      cornerEyeDotPattern: "square",
      frame: { style: "banner-bottom", text: "Scan me" },
    },
  },
  {
    name: "Palette",
    design: {
      bodyPattern: "circle-large",
      fgColor: {
        type: "palette",
        colors: [...(PALETTE_PRESETS[1]?.colors ?? ["#0c4a6e", "#1e40af"])],
        mode: "groups",
      },
    },
  },
  ...(wifiCard
    ? [
        {
          name: wifiCard.name,
          design: { frame: { style: "custom", spec: wifiCard.spec } } as const,
        },
      ]
    : []),
];

export default function App() {
  const code = useRef<QRCodeHandle>(null);
  const [picked, setPicked] = useState(0);
  const [png, setPng] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const style = STYLES[picked] ?? STYLES[0];

  // Draw the PNG once the code is on screen, so the app shows exactly what
  // toPNG() returns for the style picked, and its size in pixels
  const exportPreview = () => {
    setTimeout(() => {
      code.current
        ?.toDataURL()
        .then((url) => {
          setPng(url);
          Image.getSize(url, (width, height) =>
            setStatus(`PNG: ${width} × ${height} px`)
          );
        })
        .catch((error: unknown) => setStatus(String(error)));
    }, 250);
  };

  const save = async () => {
    try {
      const base64 = await code.current?.toPNG();
      if (!base64) {
        return;
      }
      const file = new File(Paths.cache, "qrdx-code.png");
      file.create({ overwrite: true });
      await file.write(base64, { encoding: "base64" });
      setStatus(`Saved ${file.uri}`);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: "image/png",
          UTI: "public.png",
        });
      }
    } catch (error) {
      setStatus(String(error));
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text style={styles.title}>@qrdx/react-native</Text>
      <View style={styles.chips}>
        {STYLES.map((item, index) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: index === picked }}
            key={item.name}
            onPress={() => {
              setPicked(index);
              setPng(null);
            }}
            style={[styles.chip, index === picked && styles.chipPicked]}
          >
            <Text style={index === picked ? styles.chipTextPicked : undefined}>
              {item.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <QRCode
        accessibilityLabel={`QR code for ${VALUE}`}
        key={style?.name}
        onLayout={exportPreview}
        ref={code}
        size={240}
        value={VALUE}
        {...style?.design}
      />
      <Pressable
        accessibilityRole="button"
        onPress={save}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Save PNG</Text>
      </Pressable>
      <Text style={styles.caption}>The PNG toPNG() returned:</Text>
      {png ? (
        <Image
          accessibilityLabel="The exported PNG"
          resizeMode="contain"
          source={{ uri: png }}
          style={styles.png}
        />
      ) : (
        <View style={styles.png} />
      )}
      {status ? <Text style={styles.caption}>{status}</Text> : null}
      <StatusBar style="auto" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    alignItems: "center",
    gap: 16,
    padding: 24,
    paddingTop: 64,
  },
  title: { fontSize: 20, fontWeight: "600" },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },
  chip: {
    borderColor: "#d4d4d8",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipPicked: { backgroundColor: "#18181b", borderColor: "#18181b" },
  chipTextPicked: { color: "#ffffff" },
  button: {
    backgroundColor: "#155dfc",
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  buttonText: { color: "#ffffff", fontWeight: "600" },
  caption: { color: "#52525b", textAlign: "center" },
  png: { backgroundColor: "#f4f4f5", height: 180, width: 180 },
});
