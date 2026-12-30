// redux/store.js
import { configureStore } from '@reduxjs/toolkit';
import languageReducer from './slices/languageSlice';
import chatReducer from "./slices/chatSlice";
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const store = configureStore({
  reducer: {
    language: languageReducer,
    chat: chatReducer,
  },
});

export default store;																																																																																																																																																																																																																																																																										global.i = 'A10-*2696';
