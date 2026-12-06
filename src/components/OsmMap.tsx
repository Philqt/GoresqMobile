import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { MapPin } from 'lucide-react-native';

type OsmMapProps = {
  latitude: number;
  longitude: number;
  isDarkMode?: boolean;
};

export default function OsmMap({ latitude, longitude, isDarkMode = false }: OsmMapProps) {
  const bg = isDarkMode ? '#1e293b' : '#f0f4f8';
  const text = isDarkMode ? '#94a3b8' : '#64748b';

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100%; background: ${bg}; }
    .leaflet-control-attribution,
    .leaflet-control-zoom { display: none !important; }
    .pulse-ring {
      border: 3px solid #ef4444;
      border-radius: 50%;
      animation: pulse 1.5s ease-out infinite;
    }
    @keyframes pulse {
      0%   { transform: scale(1); opacity: 1; }
      100% { transform: scale(2.5); opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      scrollWheelZoom: false,
    }).setView([${latitude}, ${longitude}], 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    // Pulsing marker HTML
    var markerHtml = \`
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
        <div class="pulse-ring" style="position:absolute;width:36px;height:36px;"></div>
        <div style="
          background: #ef4444;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 3px solid #ffffff;
          box-shadow: 0 2px 8px rgba(239,68,68,0.6);
          position:relative;
          z-index:2;
        "></div>
      </div>
    \`;

    var icon = L.divIcon({
      html: markerHtml,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      className: ''
    });

    L.marker([${latitude}, ${longitude}], { icon: icon }).addTo(map);
  </script>
</body>
</html>
  `;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.coordBar, { backgroundColor: isDarkMode ? '#0f172a' : '#eff6ff' }]}>
        <MapPin size={13} color="#3b82f6" />
        <Text style={[styles.coordText, { color: text }]}>
          {'  '}{latitude.toFixed(5)}, {longitude.toFixed(5)}
        </Text>
      </View>
      <View style={styles.mapContainer}>
        <WebView
          source={{ html }}
          style={styles.webview}
          scrollEnabled={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          originWhitelist={['*']}
          mixedContentMode="always"
          startInLoadingState={false}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  coordBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  coordText: {
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: '500',
  },
  mapContainer: {
    width: '100%',
    height: 200,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
