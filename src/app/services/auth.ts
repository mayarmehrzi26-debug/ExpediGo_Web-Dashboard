// services/auth.ts
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { firebaseAuth, firebasestore } from "../services/firebase";

export async function signUp(email: string, password: string, name: string) {
    const userCredential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    const user = userCredential.user;
  
    await setDoc(doc(firebasestore, "users", user.uid), {
      uid: user.uid,
      email: user.email,
      name: name,
      role: "Admin",
      createdAt: new Date().toISOString()
    });
  
    return user;
  }
export async function signIn(email: string, password: string) {
  return await signInWithEmailAndPassword(firebaseAuth, email, password);
}
