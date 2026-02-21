const User = require('../models/User');
const Employee = require('../models/Employee');
const { generateToken } = require('../utils/jwt');
const { UserInputError, AuthenticationError } = require('apollo-server-express');

const resolvers = {
  Query: {
    login: async (_, { input }) => {
      try {
        const { usernameOrEmail, password } = input;

        if (!usernameOrEmail || !password) {
          throw new UserInputError('Username/Email and password are required');
        }

        const user = await User.findOne({
          $or: [
            { username: usernameOrEmail },
            { email: usernameOrEmail }
          ]
        });

        if (!user) {
          throw new AuthenticationError('Invalid credentials');
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
          throw new AuthenticationError('Invalid credentials');
        }

        const token = generateToken(user._id);

        return {
          token,
          user,
          message: 'Login successful'
        };
      } catch (error) {
        throw error;
      }
    },

    getAllEmployees: async () => {
      try {
        const employees = await Employee.find().sort({ created_at: -1 });
        return employees;
      } catch (error) {
        throw new Error(`Error fetching employees: ${error.message}`);
      }
    },

    getEmployeeById: async (_, { eid }) => {
      try {
        const employee = await Employee.findById(eid);
        
        if (!employee) {
          throw new UserInputError('Employee not found');
        }

        return employee;
      } catch (error) {
        if (error.kind === 'ObjectId') {
          throw new UserInputError('Invalid employee ID format');
        }
        throw error;
      }
    },

    searchEmployeeByDesignationOrDepartment: async (_, { designation, department }) => {
      try {
        if (!designation && !department) {
          throw new UserInputError('Please provide at least designation or department');
        }

        const query = {};
        
        if (designation && department) {
          query.$or = [
            { designation: { $regex: designation, $options: 'i' } },
            { department: { $regex: department, $options: 'i' } }
          ];
        } else if (designation) {
          query.designation = { $regex: designation, $options: 'i' };
        } else if (department) {
          query.department = { $regex: department, $options: 'i' };
        }

        const employees = await Employee.find(query);
        return employees;
      } catch (error) {
        throw new Error(`Error searching employees: ${error.message}`);
      }
    }
  },

  Mutation: {
    signup: async (_, { input }) => {
      try {
        const { username, email, password } = input;

        if (!username || !email || !password) {
          throw new UserInputError('All fields are required');
        }

        if (password.length < 6) {
          throw new UserInputError('Password must be at least 6 characters long');
        }

        const existingUser = await User.findOne({
          $or: [{ username }, { email }]
        });

        if (existingUser) {
          if (existingUser.username === username) {
            throw new UserInputError('Username already exists');
          }
          if (existingUser.email === email) {
            throw new UserInputError('Email already exists');
          }
        }

        const user = new User({
          username,
          email,
          password
        });

        await user.save();

        const token = generateToken(user._id);

        return {
          token,
          user,
          message: 'User created successfully'
        };
      } catch (error) {
        throw error;
      }
    },

    addEmployee: async (_, { input }) => {
      try {
        const { 
          first_name, 
          last_name, 
          email, 
          gender, 
          designation, 
          salary, 
          date_of_joining, 
          department,
          employee_photo 
        } = input;

        if (salary < 1000) {
          throw new UserInputError('Salary must be at least 1000');
        }

        if (!['Male', 'Female', 'Other'].includes(gender)) {
          throw new UserInputError('Gender must be Male, Female, or Other');
        }

        const existingEmployee = await Employee.findOne({ email });
        if (existingEmployee) {
          throw new UserInputError('Employee with this email already exists');
        }

        const employee = new Employee({
          first_name,
          last_name,
          email,
          gender,
          designation,
          salary,
          date_of_joining,
          department,
          employee_photo
        });

        await employee.save();
        return employee;
      } catch (error) {
        throw error;
      }
    },

    updateEmployee: async (_, { eid, input }) => {
      try {
        if (input.salary && input.salary < 1000) {
          throw new UserInputError('Salary must be at least 1000');
        }

        if (input.gender && !['Male', 'Female', 'Other'].includes(input.gender)) {
          throw new UserInputError('Gender must be Male, Female, or Other');
        }

        if (input.email) {
          const existingEmployee = await Employee.findOne({ 
            email: input.email,
            _id: { $ne: eid }
          });
          
          if (existingEmployee) {
            throw new UserInputError('Employee with this email already exists');
          }
        }

        const employee = await Employee.findByIdAndUpdate(
          eid,
          { ...input, updated_at: Date.now() },
          { new: true, runValidators: true }
        );

        if (!employee) {
          throw new UserInputError('Employee not found');
        }

        return employee;
      } catch (error) {
        if (error.kind === 'ObjectId') {
          throw new UserInputError('Invalid employee ID format');
        }
        throw error;
      }
    },

    deleteEmployee: async (_, { eid }) => {
      try {
        const employee = await Employee.findByIdAndDelete(eid);

        if (!employee) {
          throw new UserInputError('Employee not found');
        }

        return {
          message: 'Employee deleted successfully',
          success: true
        };
      } catch (error) {
        if (error.kind === 'ObjectId') {
          throw new UserInputError('Invalid employee ID format');
        }
        throw error;
      }
    }
  }
};

module.exports = resolvers;
