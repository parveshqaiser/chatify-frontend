
import { io } from "socket.io-client";

let SOCKET_URL = "http://localhost:7500";

/*
export const socketConnection = ()=>{
    return io(SOCKET_URL)
}
*/

let socket = null;

export let createSocketConnection = () => {
    
    let token = localStorage.getItem("token");
    if (!socket) {

        socket = io(SOCKET_URL, {
            auth: {
                token
            }
        });
        socket.connect();

    } else {
        socket.auth = { token };

        if (!socket.connected) {
            socket.connect();
        }
    }
    return socket;
};

export let disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};
