/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/utils/seed.js
 *  Seeds the database with:
 *    – 1 Admin account
 *    – 3 Provider accounts
 *    – Sample listings for each category
 *
 *  Run once: npm run seed
 * ─────────────────────────────────────────────
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User     = require('../models/User');
const Listing  = require('../models/Listing');
const connectDB = require('../config/db');

// ── Seed data ─────────────────────────────────────────────────────────────

const USERS = [
  {
    name:     'GME Admin',
    email:    'admin@gme-auto.ma',
    password: 'Admin@GME2024',
    role:     'admin',
  },
  {
    name:     'Garage Hassan',
    email:    'hassan@gme-auto.ma',
    password: 'Provider@1234',
    role:     'provider',
  },
  {
    name:     'Pièces Rachid',
    email:    'rachid@gme-auto.ma',
    password: 'Provider@1234',
    role:     'provider',
  },
  {
    name:     'Auto Nadia',
    email:    'nadia@gme-auto.ma',
    password: 'Provider@1234',
    role:     'provider',
  },
  {
    name:     'Haytam',
    email:    'haytam@gmail.com',
    password: 'Haytam@1234',
    role:     'provider',
  },
];

const buildListings = (users) => {
  const [, hassan, rachid, nadia] = users;

  return [
    // ── Voiture listings (hassan) ─────────────────────────────────────
    {
      user:        hassan._id,
      title:       'BMW Série 3 320d – Très bon état',
      description: 'BMW 320d diesel en excellent état, full option, entretien suivi chez concessionnaire. Carnet à jour, CT valide.',
      city:        'Casablanca',
      images:      [],
      category:    'voiture',
      details: {
        brand:    'BMW',
        model:    '320d',
        year:     2019,
        mileage:  78000,
        fuelType: 'Diesel',
        price:    185000,
      },
    },
    {
      user:        hassan._id,
      title:       'Renault Clio 4 – Essence – 2018',
      description: 'Clio 4 essence, climatisée, radar de recul, première main. Idéale pour la ville.',
      city:        'Rabat',
      images:      [],
      category:    'voiture',
      details: {
        brand:    'Renault',
        model:    'Clio 4',
        year:     2018,
        mileage:  62000,
        fuelType: 'Essence',
        price:    89000,
      },
    },

    // ── Pièce listings (rachid) ───────────────────────────────────────
    {
      user:        rachid._id,
      title:       'Kit Embrayage Complet Peugeot 308 – Neuf',
      description: 'Kit embrayage origine Sachs pour Peugeot 308 1.6 HDi. Boîte manuelle. Livraison possible sur Marrakech.',
      city:        'Marrakech',
      images:      [],
      category:    'piece',
      details: {
        partCategory:  'Transmission',
        compatibility: 'Peugeot 308 1.6 HDi 2010-2020',
        condition:     'Nouveau',
        price:         1200,
      },
    },
    {
      user:        rachid._id,
      title:       'Alternateur BMW E46 – Occasion',
      description: 'Alternateur 90A reconditionné, testé et garanti 3 mois. Compatible BMW E46 318i/320i.',
      city:        'Casablanca',
      images:      [],
      category:    'piece',
      details: {
        partCategory:  'Électricité',
        compatibility: 'BMW E46 318i / 320i 1998-2006',
        condition:     'Occasion',
        price:         950,
      },
    },

    // ── Mécanique listing (nadia) ─────────────────────────────────────
    {
      user:        nadia._id,
      title:       'Spécialiste Boîte Automatique – Garage Auto Nadia',
      description: 'Réparation et reconditionnement de boîtes automatiques ZF, Aisin, DSG. Diagnostic électronique sur place. Devis gratuit.',
      city:        'Fès',
      images:      [],
      category:    'mecanique',
      details: {
        garageLocation:       'Zone Industrielle Sidi Brahim, Fès',
        specialization:       'Boîte Automatique – ZF / Aisin / DSG',
        pricePerConsultation: 150,
        contactPhone:         '+212661234567',
      },
    },

    // ── Consultation listing (hassan) ─────────────────────────────────
    {
      user:        hassan._id,
      title:       'Diagnostic Automobile Professionnel – Casablanca',
      description: 'Diagnostic électronique complet avec équipement Bosch KTS. Lecture des codes défauts, reprogrammation calculateur, suppression EGR/FAP.',
      city:        'Casablanca',
      images:      [],
      category:    'consultation',
      details: {
        garageLocation:       'Hay Mohammadi, Casablanca',
        specialization:       'Diagnostic Électronique – Programmation ECU',
        pricePerConsultation: 200,
        contactPhone:         '+212522987654',
      },
    },
  ];
};

// ── Main seed function ────────────────────────────────────────────────────
const seed = async () => {
  try {
    await connectDB();
    console.log('🌱  Starting seed...\n');

    // Clear existing data
    await User.deleteMany({});
    await Listing.deleteMany({});
    console.log('🗑️   Cleared existing users and listings.');

    // Create users (passwords auto-hashed via pre-save hook)
    const createdUsers = await User.create(USERS);
    console.log(`✅  Created ${createdUsers.length} users:`);
    createdUsers.forEach((u) => console.log(`    • ${u.role.padEnd(10)} ${u.email}`));

    // Create listings
    const listingsData  = buildListings(createdUsers);
    const createdListings = await Listing.insertMany(listingsData);
    console.log(`\n✅  Created ${createdListings.length} sample listings.`);

    console.log('\n──────────────────────────────────────────────');
    console.log('🚀  Seed complete! Login credentials:');
    console.log('──────────────────────────────────────────────');
    console.log('  ADMIN    admin@gme-auto.ma     / Admin@GME2024');
    console.log('  PROVIDER hassan@gme-auto.ma    / Provider@1234');
    console.log('  PROVIDER rachid@gme-auto.ma    / Provider@1234');
    console.log('  PROVIDER nadia@gme-auto.ma     / Provider@1234');
    console.log('  PROVIDER haytam@gmail.com      / Haytam@1234');
    console.log('──────────────────────────────────────────────\n');

    process.exit(0);

  } catch (err) {
    console.error('❌  Seed failed:', err.message);
    process.exit(1);
  }
};

seed();
