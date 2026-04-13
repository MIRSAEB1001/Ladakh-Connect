import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, deleteDoc, doc } from "firebase/firestore";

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

const clearUsers = async () => {
    try {
        console.log("Fetching users...");
        const querySnapshot = await getDocs(collection(db, "users"));

        if (querySnapshot.empty) {
            console.log("No users found to delete.");
            process.exit(0);
        }

        console.log(`Found ${querySnapshot.size} users. Deleting...`);

        const deletePromises = querySnapshot.docs.map(document => {
            console.log(`Deleting user: ${document.id}`);
            return deleteDoc(doc(db, "users", document.id));
        });

        await Promise.all(deletePromises);

        console.log("SUCCESS: All users deleted from Firestore.");
        process.exit(0);
    } catch (error) {
        console.error("ERROR Clearing Users:", error);
        process.exit(1);
    }
};

clearUsers();
