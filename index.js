// CommonJS backend 
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');

const Stripe = require('stripe');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

dotenv.config();

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
const app = express();
const jwt = require('jsonwebtoken');
const port = process.env.PORT || 4000;

app.use(cors({
  origin:['https://benenest-91d83.web.app/',
    'http://localhost:5173'
  ],
  credentials: true
}));
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.qvrobjq.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Collections
async function connectDB() {
  try {
    // await client.connect();
    const db = client.db('BeneNestDB');
    categoryCollection = db.collection('categories');
    scholarshipCollection = db.collection('scholarships');
    applicationsCollection = db.collection('applications');
    userCollection = db.collection('users');
    reviewCollection = db.collection('reviews');
    contactCollection = db.collection('contacts');
    newsletterCollection = db.collection('newsletter');
    console.log('✅ Connected to MongoDB');
  } catch (err) {
    console.error(' MongoDB Connection Error:', err.message);
  }
}
//jwt 
 app.post('/jwt', async (req, res) => {
  try {
    const userData = req.body; 
    const token = jwt.sign(userData, process.env.JWT_ACCESS_SECRET, { expiresIn: '2d' });

   
    res.send({ token });
  } catch (err) {
    console.error('JWT issuing error:', err);
    res.status(500).send({ message: 'Failed to issue token' });
  }
});
//NEWSLETTER
app.post('/newsletter', async (req, res) => {
      try {
        const { email } = req.body;
        if (!email || !email.includes('@')) {
          return res.status(400).send({ message: 'Invalid email' });
        }
        const existing = await newsletterCollection.findOne({ email });
        if (existing) {
          return res.status(400).send({ message: 'Email already subscribed' });
        }
        const result = await newsletterCollection.insertOne({
          email,
          subscribedAt: new Date()
        });
        res.send({ message: 'Subscription successful', result });
      } catch (err) {
        console.error('Newsletter subscription error:', err);
        res.status(500).send({ message: 'Server error' });
      }
    });

    app.get('/newsletter', async (req, res) => {
  try {
    const result = await newsletterCollection.find().toArray();
    res.send(result);
  } catch (err) {
    console.error(' Failed to fetch mail address:', err);
    res.status(500).send({ error: 'Failed to fetch mail address' });
  }
});
    
//CONTACTS
app.get('/contacts', async (req, res) => {
  try {
    const result = await contactCollection.find().toArray();
    res.send(result);
  } catch (err) {
    console.error(' Failed to fetch messages:', err);
    res.status(500).send({ error: 'Failed to fetch messages' });
  }
});
 app.post('/contacts', async (req, res) => {
      const contactData = req.body;
      try {
        const result = await contactCollection.insertOne(contactData);
        res.status(200).send({ success: true, message: 'Message sent', result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: 'Failed to send message' });
      }
    });
// STRIPE CHECKOUT SESSION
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
      success_url: `http://localhost:5173/payment-success?scholarshipId=${scholarshipId}&userId=${userId}&userName=${encodeURIComponent(
        userName
      )}&email=${encodeURIComponent(email)}`,
      cancel_url: `http://localhost:5173/payment-cancel`,
      metadata: { scholarshipId, userId, userName, email },
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error('❌ Stripe session error', err);
    res.status(500).json({ error: 'Stripe session failed' });
  }
});

// APPLICATIONS
app.get('/applications', async (req, res) => {
  try {
    const { userEmail } = req.query;
    const query = userEmail ? { userEmail } : {};
    const apps = await applicationsCollection.find(query).toArray();
    res.send(apps);
  } catch (err) {
    console.error(' Error fetching applications:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.post('/applications', async (req, res) => {
  try {
    const data = req.body;
    const result = await applicationsCollection.insertOne(data);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    console.error(' Error inserting application:', err);
    res.status(500).send({ message: 'Failed to submit application' });
  }
});


app.put('/applications/:id/cancel', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await applicationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { applicationStatus: 'rejected' } }
    );
    if (result.modifiedCount > 0) {
      res.send({ message: 'Application cancelled successfully' });
    } else {
      res.status(404).send({ message: 'Application not found or already cancelled' });
    }
  } catch (err) {
    console.error(' Error cancelling application:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});



app.put('/applications/:id/feedback', async (req, res) => {
  try {
    const id = req.params.id;
    const { applicationFeedback } = req.body;
    const result = await applicationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { applicationFeedback } }
    );
    if (result.modifiedCount > 0) {
      res.send({ message: 'Feedback added successfully' });
    } else {
      res.status(404).send({ message: 'Application not found or feedback unchanged' });
    }
  } catch (err) {
    console.error(' Error updating feedback:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});


app.delete('/applications/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await applicationsCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) {
      res.send({ message: 'Deleted' });
    } else {
      res.status(404).send({ message: 'Not found' });
    }
  } catch (err) {
    console.error(' Error deleting application:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

// REVIEWS
app.get('/reviews', async (req, res) => {
  try {
    const { userEmail } = req.query;
    const query = userEmail ? { userEmail } : {};
    const reviews = await reviewCollection.find(query).toArray();
    res.send(reviews);
  } catch (err) {
    console.error(' Error fetching reviews:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.get('/reviews/:scholarshipId', async (req, res) => {
  try {
    const scholarshipId = req.params.scholarshipId;
    const reviews = await reviewCollection.find({ scholarshipId }).toArray();
    res.send(reviews);
  } catch (err) {
    console.error(' Failed to fetch reviews by scholarshipId:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.post('/reviews', async (req, res) => {
  try {
    const review = req.body;
    const result = await reviewCollection.insertOne(review);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    console.error(' Error creating review:', err);
    res.status(500).send({ message: 'Failed to add review' });
  }
});

app.put('/reviews/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const { rating, comment } = req.body;
    const result = await reviewCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { rating, comment } },
      { returnDocument: 'after' }
    );
    res.send(result.value);
  } catch (err) {
    console.error('Error updating review:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.delete('/reviews/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await reviewCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) res.send({ message: 'Deleted' });
    else res.status(404).send({ message: 'Not found' });
  } catch (err) {
    console.error(' Error deleting review:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

//USERS
app.get('/users', async (req, res) => {
  try {
    const { role } = req.query;
    const query = role ? { role } : {};
    const users = await userCollection.find(query).toArray();
    res.send(users);
  } catch (err) {
    console.error(' Error fetching users:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.post('/users', async (req, res) => {
  try {
    const { name, email, photoURL, role } = req.body;
    const existingUser = await userCollection.findOne({ email });
    if (existingUser) {
      return res.status(200).send({ message: 'User already exists' });
    }
    const newUser = {
      name,
      email,
      photoURL,
      role: role || 'user',
      createdAt: new Date(),
    };
    const result = await userCollection.insertOne(newUser);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    console.error(' Error inserting user:', err);
    res.status(500).send({ message: 'Failed to create user' });
  }
});

app.put('/users/role/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const { role } = req.body;
    const result = await userCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { role } }
    );
    if (result.modifiedCount > 0) {
      res.send({ message: 'User role updated successfully' });
    } else {
      res.status(404).send({ message: 'User not found or role unchanged' });
    }
  } catch (err) {
    console.error(' Error updating user role:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.delete('/users/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await userCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) {
      res.send({ message: 'User deleted successfully' });
    } else {
      res.status(404).send({ message: 'User not found' });
    }
  } catch (err) {
    console.error(' Error deleting user:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.get('/users/:email', async (req, res) => {
  try {
    const email = req.params.email;
    const user = await userCollection.findOne({ email });
    if (!user) return res.status(404).send({ message: 'User not found' });
    res.send(user);
  } catch (err) {
    console.error(' Error fetching user:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.put('/users/:email', async (req, res) => {
  try {
    const email = req.params.email;
    const { name, photoURL } = req.body;
    const result = await userCollection.updateOne(
      { email },
      { $set: { name, photoURL } },
      { upsert: true }
    );
    res.send(result);
  } catch (err) {
    console.error(' Profile update error:', err);
    res.status(500).send({ message: 'Profile update failed' });
  }
});

//SCHOLARSHIPS
app.get('/scholarships', async (req, res) => {
  try {
    const { scholarshipCategory, page = 1, limit = 6 } = req.query;
    const query = {};
    if (scholarshipCategory) query.scholarshipCategory = scholarshipCategory;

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
  } catch (err) {
    console.error('Error fetching scholarships:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});




app.put('/scholarships/:id', async(req, res)=>{
      const id = req.params.id;
      const filter = {_id: new ObjectId(id)}
      const options = { upsert: true};
      const updatedScholarship = req.body;
      const updatedDoc = {
        $set: updatedScholarship
      }
      const result = await scholarshipCollection.updateOne(filter, updatedDoc, options);
      res.send(result);
})



app.delete('/scholarships/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await scholarshipCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) {
      res.send({ success: true, _id: id });
    } else {
      res.status(404).send({ error: 'Not found' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: 'Server error' });
  }
});


app.get('/scholarships/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await scholarshipCollection.findOne({ _id: new ObjectId(id) });
    res.send(result);
  } catch (err) {
    console.error(' Error fetching scholarship:', err);
    res.status(500).send({ message: 'Internal server error' });
  }
});

app.post('/scholarships', async (req, res) => {
  try {
    const result = await scholarshipCollection.insertOne(req.body);
    res.send({ insertedId: result.insertedId });
  } catch (err) {
    console.error('Error adding scholarship:', err);
    res.status(500).send({ message: 'Failed to add scholarship' });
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
    console.error(' Error fetching top scholarships:', err);
    res.status(500).send({ error: 'Internal Server Error' });
  }
});

// CATEGORIES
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
    console.error('❌ Failed to fetch single category:', err);
    res.status(400).send({ error: 'Invalid ID format' });
  }
});

// Start server after DB connected
connectDB().then(() => {
  app.listen(port, () => console.log(`🚀 Server running on http://localhost:${port}`));
});
