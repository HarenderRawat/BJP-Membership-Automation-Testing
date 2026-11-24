export interface GeographyData {
  state: string;
  district: string;
  assemblyConstituency: string;
  parliamentaryConstituency: string;
  pincode: string;
}

export interface UserProfileData {
  salutation: string;
  name: string;
  gender: 'Male' | 'Female' | 'Other';
  email: string;
  dob: {
    day: string;
    month: string;
    year: string;
    formatted: string; // DD-MM-YYYY
  };
  address: string;
  geography: GeographyData;
  religion?: string;
  category?: string;
  caste?: string;
  education?: string;
  profession?: string;
  voterId?: string;
  whatsapp?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  twitterUrl?: string;
}

export const testDataConfig = {
  // Controlled sequential phone number ranges
  phonePools: {
    smokeAndAuth: {
      start: 5000600101,
      end: 5000600109,
      current: 5000600104, // 101, 102, 103 were used in exploratory phase
    },
    profileEditLimits: {
      start: 5000600110,
      end: 5000600119,
      current: 5000600110,
    },
    cancellationAndAdmin: {
      start: 5000600120,
      end: 5000600129,
      current: 5000600120,
    },
    roleUpgrades: {
      start: 5000600130,
      end: 5000600139,
      current: 5000600130,
    },
  },

  standardUser: <UserProfileData>{
    salutation: 'Mr',
    name: 'Rahul Sharma',
    gender: 'Male',
    email: 'harender.rawat@jarvis.consulting',
    dob: {
      day: '15',
      month: '11',
      year: '1995',
      formatted: '17-11-1995',
    },
    address: '124, Civil Lines',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Agra',
      assemblyConstituency: 'Agra Rural - 90',
      parliamentaryConstituency: '19 - Fatehpur Sikri',
      pincode: '282001',
    },
    religion: 'Hinduism',
    category: 'GEN',
    caste: 'Sharma',
    education: 'Graduate',
    profession: 'Business',
    voterId: 'UP9012345678',
    whatsapp: '9876543210',
    facebookUrl: 'https://facebook.com/bjp.test.profile',
    instagramUrl: 'https://instagram.com/bjp.test.profile',
    twitterUrl: 'https://x.com/bjp_test_profile',
  },

  familyMembers: [
    {
      fullName: 'Sunita Sharma',
      relationship: 'Wife',
      gender: 'Female',
      dob: '12-05-1997',
      mobile: '9876500001',
    },
    {
      fullName: 'Aarav Sharma',
      relationship: 'Son',
      gender: 'Male',
      dob: '20-08-2020',
      mobile: '',
    }
  ]
};
