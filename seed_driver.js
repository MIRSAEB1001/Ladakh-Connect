import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";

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
const auth = getAuth(app);
const db = getFirestore(app);

const seedDriver = async () => {
    try {
        const email = "driver@test.com";
        const password = "TestDriver123";
        const mobile = "9876543211";

        console.log("Creating Driver Auth User...");
        let userCredential;
        try {
            userCredential = await createUserWithEmailAndPassword(auth, email, password);
        } catch (e) {
            if (e.code === 'auth/email-already-in-use') {
                console.log("User already exists, signing in...");
                userCredential = await signInWithEmailAndPassword(auth, email, password);
            } else {
                throw e;
            }
        }

        const uid = userCredential.user.uid;
        console.log(`Driver Auth Created. UID: ${uid}`);

        const driverData = {
            uid: uid,
            name: "Test Driver",
            mobile: mobile,
            role: "owner",
            email: email,
            vehicleNo: "JK-01-AB-1234",
            vehicleType: "Toyota Innova",
            verificationStatus: "verified", // Auto-verify for testing
            documents: {
                dl: "https://via.placeholder.com/150",
                rc: "https://via.placeholder.com/150",
                insurance: "https://via.placeholder.com/150",
                vehicleFront: "https://via.placeholder.com/150"
            }
        };

        console.log("Creating Driver Firestore Document...");
        await setDoc(doc(db, 'users', uid), driverData);
        console.log("Driver Firestore Document Created.");

        console.log("SUCCESS: Driver Account Seeded.");
        process.exit(0);
    } catch (error) {
        console.error("ERROR Seeding Driver:", error);
        process.exit(1);
    }
};

seedDriver();
