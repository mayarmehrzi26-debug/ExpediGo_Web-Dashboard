import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { firebaseAuth, firestore } from '../services/firebase';

export async function signUp(email: string, password: string) {
  const userCredential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  const user = userCredential.user;

  // Ajout du rôle dans Firestore
  await setDoc(doc(firestore, 'users', user.uid), {
    email: user.email,
    role: 'Admin',
  });

  return user;
}

export async function signIn(email: string, password: string) {
  return await signInWithEmailAndPassword(firebaseAuth, email, password);
}
