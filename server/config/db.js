import mongoose from "mongoose";

let cachedPromise = null;
let listenerAttached = false;

export async function connectToDatabase(){
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!listenerAttached) {
        listenerAttached = true;
        mongoose.connection.on('connected', ()=>{
            console.log("Successfully connected to MongoDB.")
        });
        mongoose.connection.on('disconnected', ()=>{
            cachedPromise = null;
        });
    }

    if (!cachedPromise) {
        cachedPromise = mongoose.connect(process.env.MONGODB_URI).catch((err) => {
            cachedPromise = null;
            throw err;
        });
    }

    await cachedPromise;
    return mongoose.connection;
}