require('dotenv').config();

const mongoose=require('mongoose');
mongoose.connect('mongodb://127.0.0.1:27017/auth-api');

const express=require('express');
const app=express();
app.set('view engine','ejs');
app.set('views','./views');


const userRoute=require('./routes/userRoute');

app.use('/api',userRoute);
const authRoute=require('./routes/authRoute');

app.use('/',authRoute);


const port=process.env.SERVER_PORT || 3000;
app.listen(port,()=>{
    console.log('server listening on port',port);
})