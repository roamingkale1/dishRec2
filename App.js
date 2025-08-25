// App.js
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  createContext,
  useContext,
} from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Papa from "papaparse";
import SHA512 from "crypto-js/sha512";

// ========================= LOCAL API CONFIG =========================
// Start your Express server (port 3000): node server.js
// iOS Simulator: http://localhost:3000
// Android Emulator: http://10.0.2.2:3000
// Physical device: http://<your-computer-LAN-IP>:3000
const API_BASE = "https://1d8e3a4ad073.ngrok-free.app";

async function postJSON(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {}
  if (!res.ok) {
    const msg = data?.error || text || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

// ========================= CSV for recipes =========================
const CSV_URL =
  "https://raw.githubusercontent.com/roamingkale1/dishRec/main/assets/recipe.csv";
const IMG_BASE =
  "https://raw.githubusercontent.com/roamingkale1/dishRec/main/assets/foodImg";

// ========================= Auth Context =========================
const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("@dishrec_user");
        if (raw) setUser(JSON.parse(raw));
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const register = async (username, password) => {
    const uname = username.trim();
    if (!uname) throw new Error("Username required.");
    if (!password) throw new Error("Password required.");

    const password_hash = SHA512(password).toString();
    await postJSON("/register", { username: uname, password_hash });

    const profile = { username: uname };
    await AsyncStorage.setItem("@dishrec_user", JSON.stringify(profile));
    setUser(profile);
    Alert.alert("Register", `Account created for ${uname}`);
  };

  const login = async (username, password) => {
    const uname = username.trim();
    if (!uname) throw new Error("Username required.");
    if (!password) throw new Error("Password required.");

    const password_hash = SHA512(password).toString();
    await postJSON("/login", { username: uname, password_hash });

    const profile = { username: uname };
    await AsyncStorage.setItem("@dishrec_user", JSON.stringify(profile));
    setUser(profile);
    Alert.alert("Log in", `Welcome, ${uname}!`);
  };

  const logout = async () => {
    await AsyncStorage.removeItem("@dishrec_user");
    setUser(null);
  };

  const value = { user, register, login, logout };

  if (booting) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.dim}>Loading…</Text>
      </SafeAreaView>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ========================= UI Screens =========================
const Stack = createNativeStackNavigator();

function HomeScreen({ navigation }) {
  const [rows, setRows] = useState([]);
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(CSV_URL);
        if (!res.ok) throw new Error(`CSV fetch failed: ${res.status}`);
        const text = await res.text();
        const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
        const data = (parsed.data || []).filter((r) => r.Title && r.Image_Name);
        setRows(data);
        if (data.length) {
          const r = data[Math.floor(Math.random() * data.length)];
          setRecipe({
            title: r.Title,
            imgUri: `${IMG_BASE}/${r.Image_Name}.jpg`,
          });
        }
      } catch (e) {
        setErr(String(e.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const pickRandom = () => {
    if (!rows.length) return;
    const r = rows[Math.floor(Math.random() * rows.length)];
    setRecipe({
      title: r.Title,
      imgUri: `${IMG_BASE}/${r.Image_Name}.jpg`,
    });
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: "DishRec",
      headerLeft: () =>
        user ? (
          <View style={styles.headerPill}>
            <Text style={styles.headerPillText}>{user.username}</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => navigation.navigate("Profile")}
          >
            <Text style={styles.headerBtnText}>Profile</Text>
          </TouchableOpacity>
        ),
      headerRight: () =>
        user ? (
          <TouchableOpacity style={styles.headerBtnGhost} onPress={logout}>
            <Text style={styles.headerBtnGhostText}>Logout</Text>
          </TouchableOpacity>
        ) : null,
    });
  }, [navigation, user, logout]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.dim}>Loading recipe…</Text>
      </SafeAreaView>
    );
  }
  if (err) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.error}>Error: {err}</Text>
      </SafeAreaView>
    );
  }
  if (!recipe) {
    return (
      <SafeAreaView style={styles.center}>
        <Text>No recipe found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>{recipe.title}</Text>
        <Image
          source={{ uri: recipe.imgUri }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setErr(`Could not load image at ${recipe.imgUri}`)}
        />
        <TouchableOpacity onPress={pickRandom} style={styles.button}>
          <Text style={styles.buttonText}>Shuffle Recipe</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function ProfileScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { register, login } = useAuth();

  const canSubmit = useMemo(
    () => username.trim().length > 0 && password.trim().length > 0,
    [username, password]
  );

  const onRegister = async () => {
    if (!canSubmit) return;
    try {
      await register(username, password);
      navigation.goBack();
    } catch (e) {
      Alert.alert("Register failed", String(e.message || e));
    }
  };

  const onLogin = async () => {
    if (!canSubmit) return;
    try {
      await login(username, password);
      navigation.goBack();
    } catch (e) {
      Alert.alert("Login failed", String(e.message || e));
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.safe}
    >
      <View style={[styles.container, { paddingHorizontal: 20 }]}>
        <Text style={[styles.title, { marginBottom: 8 }]}>Your Account</Text>

        <Text style={styles.inputLabel}>Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="Enter username"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          returnKeyType="next"
        />

        <Text style={styles.inputLabel}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          secureTextEntry
          style={styles.input}
          returnKeyType="done"
        />

        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={onRegister}
            style={[styles.actionBtn, !canSubmit && styles.actionBtnDisabled]}
            disabled={!canSubmit}
          >
            <Text style={styles.actionText}>Register</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogin}
            style={[styles.actionBtn, !canSubmit && styles.actionBtnDisabled]}
            disabled={!canSubmit}
          >
            <Text style={styles.actionText}>Log in</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ========================= Root =========================
export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerTitleAlign: "center" }}>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </AuthProvider>
  );
}

// ========================= Styles =========================
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 16 },

  headerBtn: {
    backgroundColor: "#111",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  headerBtnText: { color: "#fff", fontWeight: "600" },
  headerBtnGhost: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#111",
  },
  headerBtnGhostText: { color: "#111", fontWeight: "600" },
  headerPill: {
    backgroundColor: "#111",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  headerPillText: { color: "#fff", fontWeight: "700" },

  title: { fontSize: 20, fontWeight: "700", textAlign: "center", marginBottom: 12 },
  dim: { color: "#666", marginTop: 8 },
  error: { color: "#c00", textAlign: "center" },
  image: { width: 320, height: 220, borderRadius: 10, backgroundColor: "#eee" },

  button: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#111",
    borderRadius: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600" },

  inputLabel: { fontSize: 12, color: "#555", marginTop: 8, marginBottom: 4, alignSelf: "flex-start" },
  input: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 14, width: "100%" },
  actionBtn: {
    flex: 1,
    backgroundColor: "#111",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  actionBtnDisabled: { backgroundColor: "#999" },
  actionText: { color: "#fff", fontWeight: "600" },
});
