require('dotenv').config();
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');

mongoose.connect('mongodb://127.0.0.1:27017/auth-api');
const {Server}= require('socket.io');
const {SocketServer}= require('./socketHandle')
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set('view engine', 'ejs');
app.set('views', './views');

const userRoute = require('./routes/userRoute');
const authRoute = require('./routes/authRoute');

app.use('/api', userRoute);
app.use('/', authRoute);

const port = process.env.SERVER_PORT || 3000;

let server;
server=app.listen(port, () => {
  console.log('server listening on port', port);
});


const io = new Server(server, {
  pingTimeout: 6000,
  cors: {
    origin: "http://localhost:5173",  
    methods: ["GET", "POST"],
  }
});


io.on("connection",(socket)=>{
  console.log("connnection success",socket.id);
  SocketServer(socket,io)
})