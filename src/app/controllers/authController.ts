import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { firebaseAuth } from "../services/firebase";

export async function signUp(email: string, password: string) {
  return await createUserWithEmailAndPassword(firebaseAuth, email, password);
}

export async function signIn(email: string, password: string) {
  return await signInWithEmailAndPassword(firebaseAuth, email, password);
}
