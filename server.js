const express = require('express');
const app = express();
const tasks = [{id: 1, title: 'Вивчити Pug', completed: true}];
let nextId = 2;
const Joi = require('joi');
const titleRule = Joi.string().trim().min(3).max(100);
const createRule = Joi.object({title:titleRule.required()});
const updateRule = Joi.object({title:titleRule, completed:Joi.boolean()}).min(1);
function validate(schema) {
  return (req, res, next) => {
    const result = schema.validate(req.body || {});
    if (result.error) return res.status(400).json({message:result.error.details[0].message});
    req.body = result.value;
    next();
  };
}
app.use(express.static('public'));
app.set('view engine', 'pug');
app.use(express.json());
app.get('/tasks', (req, res) => res.render('tasks', {tasks}));
app.get('/api/tasks', (req, res) => res.json(tasks));
app.post('/api/tasks', validate(createRule), (req, res) => {
  const title = req.body?.title;
  if (typeof title !== 'string' || !title.trim()) return res.status(400).json({message:'Введіть назву'});
  const task = {id: nextId++, title: title.trim(), completed: false};
  tasks.push(task);
  res.status(201).json({message:'Додано', task});
});
app.put('/api/tasks/:id', validate(updateRule), (req, res) => {
  const task = tasks.find(t => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({message:'Задачу не знайдено'});
  if (typeof req.body.title === 'string') task.title = req.body.title.trim();
  if (typeof req.body.completed === 'boolean') task.completed = req.body.completed;
  res.json({message:'Оновлено', task});
});
app.delete('/api/tasks/:id', (req, res) => {
  const index = tasks.findIndex(t => t.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({message:'Задачу не знайдено'});
  tasks.splice(index, 1);
  res.json({message:'Видалено'});
});
app.listen(process.env.PORT || 3000);
