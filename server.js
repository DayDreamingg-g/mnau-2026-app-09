require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw Error('Потрібен JWT_SECRET довжиною від 32 символів');
const app = express();
app.use(express.json({limit:'16kb'}));
const User = mongoose.model('User',new mongoose.Schema({
  username:{type:String,required:true}, email:{type:String,unique:true,required:true}, hash:String
}));
const Task = mongoose.model('Task',new mongoose.Schema({
  title:{type:String,required:true,trim:true}, completed:{type:Boolean,default:false},
  userId:{type:mongoose.Schema.Types.ObjectId,required:true}
}));
const token = user => jwt.sign({},secret,{subject:user.id,algorithm:'HS256',expiresIn:'1h'});
app.post('/api/auth/register', async (req,res) => {
  const {username,email,password} = req.body || {};
  if (![username,email,password].every(x => typeof x === 'string') ||
      !username.trim() || !email.includes('@') || password.length < 8 ||
      Buffer.byteLength(password) > 72) return res.sendStatus(400);
  const user = await User.create({username:username.trim(),email:email.trim().toLowerCase(),
    hash:await bcrypt.hash(password,12)});
  res.status(201).json({token:token(user)});
});
app.post('/api/auth/login', async (req,res) => {
  const {email,password} = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.sendStatus(400);
  const user = await User.findOne({email:email.trim().toLowerCase()});
  if (!user || !(await bcrypt.compare(password,user.hash))) return res.sendStatus(401);
  res.json({token:token(user)});
});
app.use('/api/tasks',(req,res,next) => {
  const auth = req.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return res.sendStatus(401);
  try {
    req.userId = jwt.verify(auth.slice(7),secret,{algorithms:['HS256']}).sub;
    next();
  } catch { res.sendStatus(401); }
});
app.get('/api/tasks',async (req,res) => res.json(await Task.find({userId:req.userId})));
app.post('/api/tasks',async (req,res) => {
  if (typeof req.body?.title !== 'string' || !req.body.title.trim()) return res.sendStatus(400);
  res.status(201).json(await Task.create({title:req.body.title,userId:req.userId}));
});
app.put('/api/tasks/:id',async (req,res) => {
  const updates = {};
  if (typeof req.body?.title === 'string') updates.title=req.body.title;
  if (typeof req.body?.completed === 'boolean') updates.completed=req.body.completed;
  if (!Object.keys(updates).length) return res.sendStatus(400);
  const task = await Task.findOneAndUpdate({_id:req.params.id,userId:req.userId},
    {$set:updates},{new:true,runValidators:true});
  if (!task) return res.sendStatus(404);
  res.json(task);
});
app.delete('/api/tasks/:id',async (req,res) => {
  const task = await Task.findOneAndDelete({_id:req.params.id,userId:req.userId});
  res.sendStatus(task?204:404);
});
app.use((err,req,res,next) => {
  if (err.code === 11000) return res.sendStatus(409);
  if (['CastError','ValidationError','SyntaxError'].includes(err.name)) return res.sendStatus(400);
  res.sendStatus(500);
});
mongoose.connect(process.env.DB_URI || 'mongodb://127.0.0.1:27017/tasks_auth')
  .then(() => User.init()).then(() => app.listen(process.env.PORT || 3000))
  .catch(err => {console.error(err.message);process.exitCode=1;});
