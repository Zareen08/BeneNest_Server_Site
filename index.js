const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.qvrobjq.mongodb.net/?retryWrites=true&w=majority`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    console.log(" Connected to MongoDB");

    const db = client.db('BeneNestDB');
    const categoryCollection = db.collection('categories');
    const scholarshipCollection = db.collection('scholarships');

    
    app.post('/scholarships', async (req, res) => {
  try {
    const result = await scholarshipCollection.insertOne(req.body);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    res.status(500).send({ message: 'Failed to add scholarship' });
  }
});

    app.get('/scholarships', async (req, res) => {
      try {
        const result = await scholarshipCollection.find().toArray();
        res.send(result);
      } catch (err) {
        console.error(' Failed to fetch categories:', err);
        res.status(500).send({ error: 'Failed to fetch scholarships' });
      }
    });

    app.get('/categories', async (req, res) => {
      try {
        const result = await categoryCollection.find().toArray();
        res.send(result);
      } catch (err) {
        console.error(' Failed to fetch categories:', err);
        res.status(500).send({ error: 'Failed to fetch categories' });
      }
    });

    app.get('/categories/:id', async (req, res) => {
      try {
        const result = await categoryCollection.findOne({ _id: new ObjectId(req.params.id) });
        if (!result) return res.status(404).send({ error: 'Category not found' });
        res.send(result);
      } catch (err) {
        console.error(' Failed to fetch single category:', err);
        res.status(400).send({ error: 'Invalid ID format' });
      }
    });

  } catch (err) {
    console.error(' MongoDB Connection Error:', err.message);
  }
}

run().then(() => {
  app.listen(port, () => {
    console.log(`🚀 Server running on http://localhost:${port}`);
  });
});
