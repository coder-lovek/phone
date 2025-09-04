
let onlineUsers = []

const SocketServer = async (socket, io) => {
    socket.emit("me",socket.id);
    socket.on("join", (user) => {
        socket.join(user.id)
        const existingUser = onlineUsers.find((u) => u.userId === user.id)
        if (existingUser) {
            existingUser.socketId = socket.id

        } else {
            onlineUsers.push({
                userId: user.id,
                name: user.name,
                socketId: socket.id
            })
        }

        // console.log(onlineUsers)
        io.emit("get-online-users", onlineUsers);

    })
    socket.on("callToUser",(data)=>{
        console.log(`backend catch-incoming call ${data.from +'- '+ data.name} `);
        let userSocketData= onlineUsers.find((user)=>user.userId==data.callToUserId);
        if(userSocketData){
            console.log("call TO user")
            io.to(userSocketData.socketId).emit("callToUser",{
                signal:data.signalData,
                from:data.from,
                name:data.name
            })
        }

    })
    socket.on("reject-call",(data)=>{
        io.to(data.to).emit("callRejected",{name:data.name});
    })
    socket.on("answer-call",(data)=>{
        io.to(data.to).emit("callAccepted",{signal:data.signal,from:data.from})
    })
    socket.on("disconnect", () => {
        // console.log("before disconnect", onlineUsers);
        onlineUsers = onlineUsers.filter((user) => user.socketId !== socket.id);
        io.emit("get-online-users", onlineUsers);

    })
}

module.exports = {
    SocketServer
}