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

const wipeCollection = async (collectionName) => {
    try {
        console.log(`Fetching ${collectionName}...`);
        const querySnapshot = await getDocs(collection(db, collectionName));

        if (querySnapshot.empty) {
            console.log(`No documents found in ${collectionName}.`);
            return;
        }

        console.log(`Found ${querySnapshot.size} documents in ${collectionName}. Deleting...`);

        const deletePromises = querySnapshot.docs.map(document => {
            return deleteDoc(doc(db, collectionName, document.id));
        });

        await Promise.all(deletePromises);
        console.log(`SUCCESS: All documents deleted from ${collectionName}.`);
    } catch (error) {
        console.error(`ERROR Clearing ${collectionName}:`, error);
    }
};

const wipeAllData = async () => {
    // Parallel execution for speed
    await Promise.all([
        wipeCollection("users"),
        wipeCollection("trips"),
        wipeCollection("rideOffers")
    ]);
    console.log("-----------------------------------");
    console.log("FULL DATABASE WIPE COMPLETE.");
    process.exit(0);
};

wipeAllData();
