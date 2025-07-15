// CommonJS version

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const Stripe = require('stripe');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

dotenv.config();

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.qvrobjq.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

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
    console.log('✅ Connected to MongoDB');

    const db = client.db('BeneNestDB');
    const categoryCollection = db.collection('categories');
    const scholarshipCollection = db.collection('scholarships');
    const applicationsCollection = db.collection('applications');
    const userCollection = db.collection('users');
    const reviewCollection = db.collection('reviews');

    //  Stripe Checkout Session
    app.post('/create-checkout-session', async (req, res) => {
      try {
        const { scholarshipId, userId, userName, email, applicationFees } = req.body;

        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          mode: 'payment',
          line_items: [
            {
              price_data: {
                currency: 'usd',
                product_data: {
                  name: `Scholarship Application Fee`,
                  description: `Application for ${scholarshipId}`,
                },
                unit_amount: applicationFees * 100,
              },
              quantity: 1,
            },
          ],
          success_url: `http://localhost:5173/payment-success?scholarshipId=${scholarshipId}&userId=${userId}&userName=${encodeURIComponent(userName)}&email=${encodeURIComponent(email)}`,
          cancel_url: `http://localhost:5173/payment-cancel`,
          metadata: { scholarshipId, userId, userName, email },
        });

        res.json({ url: session.url });
      } catch (err) {
        console.error('Stripe session error', err);
        res.status(500).json({ error: 'Stripe session failed' });
      }
    });

    // Save Application
    app.get('/applications', async (req, res) => {
  try {
    const { userId } = req.query;
    const query = userId ? { userId } : {};
    const apps = await applicationsCollection.find(query).toArray();
    res.send(apps);
  } catch (err) {
    console.error('Error fetching applications:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.put('/applications/:id/cancel', async (req, res) => {
  try {
    const id = req.params.id;

    // Update the applicationStatus to 'Rejected'
    const result = await applicationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { applicationStatus: 'Rejected' } }
    );

    if (result.modifiedCount === 1) {
      res.send({ message: 'Application cancelled successfully' });
    } else {
      res.status(404).send({ message: 'Application not found or already cancelled' });
    }
  } catch (err) {
    console.error('Error cancelling application:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});


app.delete('/applications/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await applicationsCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) res.send({ message: 'Deleted' });
    else res.status(404).send({ message: 'Not found' });
  } catch (err) {
    console.error('Error deleting application:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});
    app.post('/applications', async (req, res) => {
      try {
        const data = req.body;
        const result = await applicationsCollection.insertOne(data);
        res.send({ insertedId: result.insertedId });
      } catch (err) {
        res.status(500).send({ message: 'Failed to submit application' });
      }
    });

    //  Reviews
    app.get('/reviews', async (req, res) => {
      const userEmail = req.query.userEmail;
      const reviews = await reviewCollection.find({ userEmail }).toArray();
      res.send(reviews);
    });
   

    app.get('/reviews/:scholarshipId', async (req, res) => {
  try {
    const scholarshipId = req.params.scholarshipId;
    const reviews = await reviewCollection
      .find({ scholarshipId })  
      .toArray();
    res.send(reviews);
  } catch (err) {
    console.error('Failed to fetch reviews by scholarshipId:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});
    app.post('/reviews', async (req, res) => {
  try {
    const review = req.body;
    const result = await reviewCollection.insertOne(review);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    console.error('Error creating review:', err);
    res.status(500).send({ message: 'Failed to add review' });
  }
});

    app.put('/reviews/:id', async (req, res) => {
      const id = req.params.id;
      const { rating, comment } = req.body;
      const result = await reviewCollection.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: { rating, comment } },
        { returnDocument: 'after' }
      );
      res.send(result.value);
    });

    app.delete('/reviews/:id', async (req, res) => {
      const id = req.params.id;
      const result = await reviewCollection.deleteOne({ _id: new ObjectId(id) });
      if (result.deletedCount > 0) res.send({ message: 'Deleted' });
      else res.status(404).send({ message: 'Not found' });
    });

    //  Users
    app.get('/users/:email', async (req, res) => {
      const email = req.params.email;
      const user = await userCollection.findOne({ email });
      if (!user) return res.status(404).send({ message: 'User not found' });
      res.send(user);
    });

    app.put('/users/:email', async (req, res) => {
  const email = req.params.email;
  const { name, photoURL } = req.body;

  try {
    const result = await userCollection.updateOne(
      { email },
      { $set: { name, photoURL } },
      { upsert: true } 
    );

    res.send(result); 
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).send({ message: 'Profile update failed' });
  }
});


    //  Scholarships
    app.get('/scholarships/:id', async (req, res) => {
      const id = req.params.id;
      const result = await scholarshipCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });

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
        const { scholarshipCategory, page = 1, limit = 6 } = req.query;
        const query = {};
        if (scholarshipCategory) {
          query.scholarshipCategory = scholarshipCategory;
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const total = await scholarshipCollection.countDocuments(query);
        const scholarships = await scholarshipCollection
          .find(query)
          .skip(skip)
          .limit(parseInt(limit))
          .toArray();

        res.send({
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / limit),
          data: scholarships,
        });
      } catch (error) {
        console.error('Error fetching scholarships:', error);
        res.status(500).send({ message: 'Internal server error' });
      }
    });

    app.get('/top-scholarships', async (req, res) => {
      try {
        const result = await scholarshipCollection
          .find({})
          .sort({ applicationFees: 1, postDate: -1 })
          .limit(6)
          .toArray();

        res.send(result);
      } catch (err) {
        console.error('Error fetching top scholarships:', err);
        res.status(500).send({ error: 'Internal Server Error' });
      }
    });

    //  Categories
    app.get('/categories', async (req, res) => {
      try {
        const result = await categoryCollection.find().toArray();
        res.send(result);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
        res.status(500).send({ error: 'Failed to fetch categories' });
      }
    });

    app.get('/categories/:id', async (req, res) => {
      try {
        const result = await categoryCollection.findOne({ _id: new ObjectId(req.params.id) });
        if (!result) return res.status(404).send({ error: 'Category not found' });
        res.send(result);
      } catch (err) {
        console.error('Failed to fetch single category:', err);
        res.status(400).send({ error: 'Invalid ID format' });
      }
    });

  } catch (err) {
    console.error('MongoDB Connection Error:', err.message);
  }
}

run().then(() => {
  app.listen(port, () => {
    console.log(`🚀 Server running on http://localhost:${port}`);
  });
});
