import { db } from './firebase';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { UnitConfig } from '../types';

const COLLECTION = 'units';

export const UnitService = {
  getAll: async (): Promise<UnitConfig[]> => {
    try {
      const snapshot = await getDocs(collection(db, COLLECTION));
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UnitConfig));
    } catch (error) {
      console.error('Error fetching units:', error);
      return [];
    }
  },

  listenAll: (callback: (units: UnitConfig[]) => void): () => void => {
    const q = collection(db, COLLECTION);
    return onSnapshot(q, (snapshot) => {
      const units = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UnitConfig));
      callback(units);
    }, (error) => {
      console.error('Error listening to units:', error);
    });
  },

  getById: async (id: string): Promise<UnitConfig | null> => {
    try {
      const docRef = doc(db, COLLECTION, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as UnitConfig;
      }
      return null;
    } catch (error) {
      console.error('Error fetching unit:', error);
      return null;
    }
  },

  save: async (unit: UnitConfig): Promise<boolean> => {
    try {
      const docRef = doc(db, COLLECTION, unit.id);
      await setDoc(docRef, unit, { merge: true });
      return true;
    } catch (error) {
      console.error('Error saving unit:', error);
      return false;
    }
  },

  delete: async (id: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, COLLECTION, id));
      return true;
    } catch (error) {
      console.error('Error deleting unit:', error);
      return false;
    }
  }
};
