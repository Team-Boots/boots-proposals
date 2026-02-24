# Product Requirements Document (PRD)
## boots-proposal-system

**Version:** 2.0 (MVP)
**Last Updated:** February 7, 2026
**Product Owner:** Damara Carlentine
***Important:  CLAUDE READ PROJECT_CONTEXT.md

---

## 1. Executive Summary

Boots Portal is an AI-powered business operations platform built by Boots On The Ground AI. It automates the most painful parts of running a service business: creating proposals from meeting notes in 60 seconds, converting them to contracts with one click, managing clients, and tracking engagement. It was built for internal use, but it solves a universal problem that 76+ million freelancers and service businesses face every day.

The platform now includes a second major capability: the AI Report Builder. This feature takes complex, data-heavy reports (clinical studies, toxicology assessments, compliance documentation) and automates the compilation process. Users upload a protocol or example report as a template, map their source data to each section, and the AI generates a complete, structured report section-by-section with human review at every step. This is not a nice-to-have add-on. It is a second product line that opens an entirely different market at a significantly higher price point.

### The competitive Positioning Map ###

As a result of adding AI Report Builder, there could have been a break in code in the Proposal Screen Builder.  The Proposal Creation Tool is the MVP that makes this product the competitive positioning in the market today.  It needs to be best-in-class, easy to use, simple, fast, built for small business who does not want to learn how the tool works.  They simply upload a pdf or word doc or copy and paste meeting notes and the tool auto populates the fields and gives the user a chance to make any last needed edits.  



## 2. Testing (known issues)

#IMPORTANT REMINDER

1.  When creating new proposals, where users are uploading a PDF, or pasting a ReadME.MD or Addint Meeting Notes/RFP Content the system is generating an error message:

A) boots-proposals.vercel.app says
Generate error: Unexpected token '', "' ' 'json
... is not valid JSON


B) Failed to extract text from file. Please try again.


2.  The Load Template is not working in the New Proposal Section 

3.  There needs to be a clear content icon if content was loaded in the ReadMe.MD or Meeting Notes Content text box windows on the left side of the navigation 

4.  The footer text defaults to "Boots On The Ground AI &bull; Aurora, IL &bull; AI Solutions for Small Business". The &bull was added twice and needs to be removed completely from the footer text.  

## 3. Enhancements

### Needed for Scale

1.  Add e-signatures and invoicing:  This completes the Proposal, Contract, Invoice, Payment pipeline.  This allows user data to be secured with legal binding e-Signature 

2. Add New Quotes Feature: Quoting software simplifies the process of generating and sending professional sales quotes. It helps teams price deals and present terms in a succinct manner using design templates, pricing tables, and automated systems. Users that use Boots Portal can reduce manual errors and accelerate sales processes, making it easier to respond to customer inquiries with polished, accurate quotes. Built-in features like version control, interactive pricing, and automated follow-ups can also streamline deal efficiency.  While quoting tools focus on creating accurate, repeatable quotes at speed, some organizations require deeper configuration or pricing controls that fall under CPQ (Configure, Price Quote) solutions.Boots Portal should allow teams to generate customized quotes in minutes. Use dynamic pricing tables and data from their CRM to create quotes that are accurate and tailored to every customer. 

    2.1 Need the ability to find out in real time when the user opened, viewed and signed the contract. 

3.  User Authentication.  Users should be able to login and manage thier contracts, reports, and proposals.

4.  Bulk Import:  Allows legacy documents to be managed in one convienent location.

5.  Payment Integration:  Create online payment options, allowing recipients to pay immediately using their method of choice. Work with trusted payment gateways to ensure security and confidentiality.  Collecting payments is one of the most critical steps in business. Users should be able to complete the entire transaction process, including signing and paying, without ever leaving the Boots Portal 

6.  The templates need work so that it can automate document creation with customizable templates.  There should be examples to begin with that guides the user on what is the gold standard so that it prevents issues when generating the proposal, contract or report. 

7.  Add smart content feature so the system adapts documents to the recipients requirements.  

8.  Create contracts quicker by building powerful, on brand agreements that will help their business standout by leveraging custom templates, reusable blocks or an intuitive drag-and-drop editor.

9.  View real-time reporting and analytics:  Users stay informed with automated email notifications, alerting them instantly when recipients open and complete documents.

10.  Security:  This needs to be enterprise-grade security for sensitive agreements.  The e-Signature software should be E-SIGN, UETA and HIPAA compliant. Also backed by SOC 2 certification so users can sign with total confidence.

11.  Improve the system design for proposal generation where we include enhanced error handling and frontend fixes with backed API improvements.  


High Level Architecture
React Frontend
Next.js Interface
→
File Processing
PDF & Document Parser
↓
AI Processing
Claude API Integration
→
Template Engine
Dynamic Content Generation
↓
Error Handling
JSON Validation & Recovery
→
User Feedback
Status & Progress Indicators
Full interactive architecture diagram available in supplementary materials

## 4.  Future Enhancements 

1. Integrate existing payment processing software directly into Boots Portal and integrates with most popular enterprise CRM and productivity applications, to reduce errors and streamline business processes.



Project Phases

Phase 1
Critical Bug Fixes

Fix JSON parsing errors in proposal generation
Resolve PDF upload and text extraction issues
Debug template loading functionality
Implement comprehensive error logging

Phase 2
User Experience Enhancements

Add content loading indicators
Improve file upload feedback
Streamline proposal creation workflow
Enhance error messages and user guidance

Phase 3
Template System Rebuild

Rebuild template loading mechanism
Add template management interface
Create default template library
Implement template validation

Phase 4
Testing & Optimization

Comprehensive end-to-end testing
Performance optimization
User acceptance testing
Documentation and training materials
