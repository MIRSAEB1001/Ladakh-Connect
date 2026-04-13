import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDhCOMgDyxHrC_c5XqqKl_MopFpiZiD00M",
  authDomain: "ladakh-connect-8fd80.firebaseapp.com",
  projectId: "ladakh-connect-8fd80",
  storageBucket: "ladakh-connect-8fd80.firebasestorage.app",
  messagingSenderId: "123365996700",
  appId: "1:123365996700:web:7719b13b22d10d8f299559",
  measurementId: "G-9DE7J6TDLZ"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const seedRide = async () => {
    try {
        const driverUid = "x8hSQTW5I0Of9QPTZHzYUMBd6Cg1"; // From previous seed
        const driverName = "Test Driver";

        // Date: Tomorrow
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dateStr = tomorrow.toISOString().split('T')[0]; // YYYY-MM-DD

        const rideData = {
            driverId: driverUid,
            driverName: driverName,
            vehicleNo: "JK-01-AB-1234",
            vehicleType: "Toyota Innova",
            from: "Leh",
            to: "Kargil",
            date: dateStr,
            time: "10:00 AM",
            totalSeats: 7,
            bookedSeats: [],
            rating: 4.5
        };

        console.log("Creating Ride Offer...");
        const docRef = await addDoc(collection(db, 'rideOffers'), rideData);
        console.log(`Ride Offer Created. ID: ${docRef.id}`);

        console.log("SUCCESS: Ride Seeded.");
        process.exit(0);
    } catch (error) {
        console.error("ERROR Seeding Ride:", error);
        process.exit(1);
    }
};

seedRide();
