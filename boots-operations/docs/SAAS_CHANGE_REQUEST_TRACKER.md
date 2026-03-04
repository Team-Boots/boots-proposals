# Boots Portal — Change Request Tracker

> **Project:** boots-proposal-system
> **Created:** February 10, 2026
> **Production:** https://boots-proposals.vercel.app
> **Last Updated:** February 22, 2026 (Pilot-Phase.v1)

___________


#Priority - P0: Requires Immediate fix for Pilot (ASAP) 
##Add to Release 8.0

###CR-0-01:  | <CRITICAL> | Account Plan | As the owner of the Boots Portal (User Damara damara@bootsagentai.com) my account should have super access to all features, settings, etc.) and account label in header should show Enterprise.  Currently something broke and switched me to Free. 

###CR-0-02:  | <CHANGE_REQUEST> | Account Settings | Brain / Chatbot | Add new categories that allow users to add instructions to the floating chatbot inside the portal available on all screens. 

###CR-0-03:  | <CHANGE_REQUEST> | Account Settings | Brain | Portal must allow for System Roles & Permissions in order to go live for the pilot

###CR-0-04:  | <BUG> |  Clients > Client Card > Client Profile > Activity | None of the buttons inside the card work.  This needs to be fixed. 

###CR-0-05:  | <BUG> |  Proposals > Proposal Card > Convert to Contract | AI Generation Tools | The intent is to convert the already generated proposal to a contract and allow the user to use the contract wizard to edit parties, scope, payment, Terms, Legal, etc.  There should be no AI generation Tools on this page or Generate from Notes.  Those need to be moved to the Home Screen.

###CR-0-06: | <CHANGE_REQUEST> | Add a new Home page where users land after signup/magic onboarding.  The main screen should operate with 4 main features inside the body of the page (not header) and take up the entire page.  
    
    -Create Your Proposal:  
        - This is where you can + Create Proposal with Boots 
    
    -Create Your Contract: -This is where you can + Create Contract with Boots
    
    -Agent Proposal Orchestration: -This is Generate with Boots 
    
    -AI Generation Tools: 
        -This is Upload PDF, DOCX, Meeting Notes
        
###CR-0-07: | <CRITICAL> | Get magic onboarding to work

###CR-0-08: | <CRITICAL> | Get authentication to work with Google - set to internal and blocking users to get logged in



#Priority - P1: Requires fix for Pilot launch before 03-01-26
##Add to Release 8.1 

CR-1-01:  | <CHANGE_REQUEST> | Services > Service Catalog > Edit | Change the font inside the cards so the badge color shows color (blue, purple, amber, etc).  Fix the configuration so the color shows when saved. 

CR-1-02:  | <CHANGE_REQUEST> | Clients > Client Card | Add a view icon so user knows they can click on it to see the client profile.  Fix the color so it stands out - right now they are all gray background with gray text (healthcare, fitness, real estate, etc.  - let it match the color of their status (active, lead, etc.) 

CR-1-03:  | <CHANGE_REQUEST> | Services > Service Catalog > Edit | Change the font inside the cards so the badge color shows color (blue, purple, amber, etc).  Fix the configuration so the color shows when saved. 

CR-1-04:  | <CHANGE_REQUEST> | Proposals > + New Proposal > Chat with Boots AI | Change the Start over colors so it stands out more - use branding colors blue background (dark midnight blue with gold yellow accent F7B844) 


#Priority - P2: Requires fix for Pilot launch before 03-01-26
##Add to Release 8.2 

###CR-1-01:  | <CRITICAL> | Allow Admin settings to upload list of legacy clients that get saved to portal


___________________________________________________________


#System Roles

CR-C-03:  | Change Request | Roles need to be added to the account to set permissions correctly.  There should be 3 system roles
    -Super User
    -Admin User
    -Basic User 

##Super User:


#3.0 Permissions#
  
###Services
- View Services
- Edit Services
- Delete Services

###Clients
- Add Client
- Delete Client Profile
- View Client Profile
- Save Client Profile
- Add Client Service Category
- View Client Activity
- 
###Proposals
"same as above"
###Contracts
"same as above"



#Magic onboarding 


[ ] CR-C-06: | Onboarding Flow | User begins with onboarding by entering their website to scrape their use cases, pricing, About, Services, etc.  - Similar to how we built it (and working for Generate with Boots).  This is a known bug 'MAGIC ONBOARDING' and have never seen it work live.  The data then should populated in the setting page https://boots-proposals.vercel.app/settings/brain and the backend tables in Supabase.  




#Generate with Boots Changes##


[ ] CR-C-05:  Add a progress spinner so user knows the agents are working in `AgentProgressDisplay.tsx` 

[ ] CR-C-06:  Main screen for Generate with Boots colors inside the window needs to be improved:
                - Keep page background dark blue
                - Update the bubble background to white for Client, Prospect Website, and What do you know about this deal.  
                        -Text to be black font inside the bubbles 

[ ] CR-C-07:  Generate with Boots screen should be a full view layout so it's easy to read what the agents are doing.  

[ ] CR-C-08:  While agents are doing their thing, entertain the user reading the content.  Cool looks like this company does great at X, Y, Z. This was my favorite part of the entire SAAS system.  Remember NOBODY has this yet, so it needs to be the WOW moment.

[ ] CR-C-09:  The Generate with Boots screen should allow the user to add a new client when one doesn't exist +New Client

[ ] CR-C-10:  

[ ] CR-C-11:  


___________


## 2.0 Future Change Requests (Format = CR-F-01, CR-F-02, etc.)


[ ] CR-F-01: Add esignatures and invoicing.  This completes the Proposal, Contract, Invoice, Payment pipeline.  This allows user data to be secured with legal binding e-Signature 

[ ] CR-F-02:  Add New Quotes Feature: Quoting software simplifies the process of generating and sending professional sales quotes. It helps teams price deals and present terms in a succinct manner using design templates, pricing tables, and automated systems. Users that use Boots Portal can reduce manual errors and accelerate sales processes, making it easier to respond to customer inquiries with polished, accurate quotes. Built-in features like version control, interactive pricing, and automated follow-ups can also streamline deal efficiency.  While quoting tools focus on creating accurate, repeatable quotes at speed, some organizations require deeper configuration or pricing controls that fall under CPQ (Configure, Price Quote) solutions.Boots Portal should allow teams to generate customized quotes in minutes. Use dynamic pricing tables and data from their CRM to create quotes that are accurate and tailored to every customer. 

 
 [ ] CR-F-03:  Need the ability to find out in real time when the user opened, viewed and signed the contract. 
 
 [ ] CR-F-01:  User Authentication.  Users should be able to login with 3rd party providers (Google, Apple, LinkedIn)
 
 [ ] CR-F-01:  Allows legacy documents to be managed in one convienent location.
 
 [ ] CR-F-01:  Security:  This needs to be enterprise-grade security for sensitive agreements.  The e-Signature software should be E-SIGN, UETA and HIPAA compliant. Also backed by SOC 2 certification so users can sign with total confidence.

 
 [ ] CR-F-01:  Templates + Smart Intelligence:  Add smart content feature so the system adapts documents to the recipients requirements.
 
 [ ] CR-F-01:  Integrate existing payment processing software directly into Boots Portal and integrates with most popular enterprise CRM and productivity applications, to reduce errors and streamline business process
 

___________

## CR Tracker


| **Status** | Date | ID | Priority | Title | Description | Root Cause | The Fix Applied | 
|------------|------|----|----------|-------|-------------|------------|-----------------|

