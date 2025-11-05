let onlineUsers = [];

const SocketServer = async (socket, io) => {
  // Send my socket id
  socket.emit("me", socket.id);

  // User joins
  socket.on("join", (user) => {
    socket.join(user.id);

    const existingUser = onlineUsers.find((u) => u.userId === user.id);
    if (existingUser) {
      existingUser.socketId = socket.id;
    } else {
      onlineUsers.push({
        userId: user.id,
        name: user.name,
        socketId: socket.id,
      });
    }

    io.emit("get-online-users", onlineUsers);
  });

  // Call someone
  socket.on("call-to-user", (data) => {
    const userSocketData = onlineUsers.find(
      (user) => user.userId == data.callToUserId
    );
    if (userSocketData) {
      io.to(userSocketData.socketId).emit("callToUser", {
        signal: data.signalData,
        from: socket.id, // use socket.id consistently
        name: data.name,
      });
    }
  });

  // Reject call
  socket.on("reject-call", (data) => {
    io.to(data.to).emit("callRejected", { name: data.name });
  });

  // Answer call
  socket.on("answer-call", (data) => {
    io.to(data.to).emit("callAccepted", {
      signal: data.signal,
      from: socket.id,
    });
  });

  // End call
  socket.on("end-call", (data) => {
    io.to(data.to).emit("callEnded", { name: data.name });
  });

  // Disconnect
  socket.on("disconnect", () => {
    onlineUsers = onlineUsers.filter((user) => user.socketId !== socket.id);

    socket.broadcast.emit("disconnectUser", { disUser: socket.id });
    io.emit("get-online-users", onlineUsers);
  });
};

module.exports = { SocketServer };
