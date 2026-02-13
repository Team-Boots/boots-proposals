/**
 * Component Tests: ProposalWizard
 *
 * Tests the multi-step wizard for creating proposals.
 * Mocks global.fetch for /api/clients on mount.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProposalWizard from '@/components/ProposalWizard';

// ── Mock fetch for /api/clients ───────────────────────────────────────
const mockFetch = vi.fn();
const mockClients = [
  { id: 'c-1', org_id: 'org-1', name: 'Acme Corp', location: 'Chicago', email: '', phone: '', service_category: '', notes: '', status: 'active', created_at: '', updated_at: '' },
  { id: 'c-2', org_id: 'org-1', name: 'Beta Inc', location: '', email: '', phone: '', service_category: '', notes: '', status: 'active', created_at: '', updated_at: '' },
];

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(mockClients) });
  global.fetch = mockFetch;
});

const defaultProps = {
  onGenerate: vi.fn(),
  onSwitchToUpload: vi.fn(),
  onSwitchToNotes: vi.fn(),
  generating: false,
};

// ── Tests ─────────────────────────────────────────────────────────────
describe('ProposalWizard', () => {
  test('step 0 renders three entry choices', () => {
    render(<ProposalWizard {...defaultProps} />);

    expect(screen.getByText('Upload a document')).toBeInTheDocument();
    expect(screen.getByText('Paste meeting notes')).toBeInTheDocument();
    expect(screen.getByText('Answer a few questions')).toBeInTheDocument();
  });

  test('"Answer a few questions" advances to step 1', () => {
    render(<ProposalWizard {...defaultProps} />);

    fireEvent.click(screen.getByText('Answer a few questions'));

    // Step 1 shows project type heading
    expect(screen.getByText('What type of project is this?')).toBeInTheDocument();
  });

  test('step 1 renders all 7 project types', () => {
    render(<ProposalWizard {...defaultProps} />);

    // Go to step 1
    fireEvent.click(screen.getByText('Answer a few questions'));

    expect(screen.getByText('Web Application')).toBeInTheDocument();
    expect(screen.getByText('Mobile App')).toBeInTheDocument();
    expect(screen.getByText('AI & Automation')).toBeInTheDocument();
    expect(screen.getByText('Marketing Campaign')).toBeInTheDocument();
    expect(screen.getByText('Consulting')).toBeInTheDocument();
    expect(screen.getByText('Design Project')).toBeInTheDocument();
    expect(screen.getByText('Other')).toBeInTheDocument();
  });

  test('"Other" shows custom text input', () => {
    render(<ProposalWizard {...defaultProps} />);

    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('Other'));

    expect(screen.getByPlaceholderText('Describe your project type...')).toBeInTheDocument();
  });

  test('step 2 client search shows matches', async () => {
    render(<ProposalWizard {...defaultProps} />);

    // Navigate to step 2: step 0 -> step 1 -> select type -> continue -> step 2
    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('Web Application'));
    fireEvent.click(screen.getByText('Continue'));

    // Wait for clients to load
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients');
    });

    // Type in client search
    const searchInput = screen.getByPlaceholderText('Search existing clients or type a new name...');
    fireEvent.change(searchInput, { target: { value: 'Acme' } });
    fireEvent.focus(searchInput);

    // Dropdown should show matching client
    await waitFor(() => {
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    });
  });

  test('step 3 continue disabled when description empty', () => {
    render(<ProposalWizard {...defaultProps} />);

    // Navigate: step 0 -> 1 -> select type -> continue -> skip client -> step 3
    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('Web Application'));
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Skip')); // Skip client

    // Now on step 3, continue should be disabled (empty description)
    const continueBtn = screen.getByText('Continue');
    expect(continueBtn).toBeDisabled();
  });

  test('step 5 review shows collected data', () => {
    render(<ProposalWizard {...defaultProps} />);

    // Navigate all the way through
    fireEvent.click(screen.getByText('Answer a few questions'));
    // Step 1: select type
    fireEvent.click(screen.getByText('Web Application'));
    fireEvent.click(screen.getByText('Continue'));
    // Step 2: skip client
    fireEvent.click(screen.getByText('Skip'));
    // Step 3: enter description
    const textarea = screen.getByPlaceholderText(/Build a customer portal/);
    fireEvent.change(textarea, { target: { value: 'Build a customer portal for tracking orders' } });
    fireEvent.click(screen.getByText('Continue'));
    // Step 4: skip budget/timeline
    fireEvent.click(screen.getByText('Continue'));

    // Step 5: review
    expect(screen.getByText('Ready to generate')).toBeInTheDocument();
    expect(screen.getByText('Web Application')).toBeInTheDocument();
    expect(screen.getByText('Build a customer portal for tracking orders')).toBeInTheDocument();
  });

  test('generate calls onGenerate with compiled notes', () => {
    render(<ProposalWizard {...defaultProps} />);

    // Navigate all the way through
    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('AI & Automation'));
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Skip'));
    const textarea = screen.getByPlaceholderText(/Build an AI chatbot/);
    fireEvent.change(textarea, { target: { value: 'Build an AI chatbot for support' } });
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Continue'));

    // Click generate
    fireEvent.click(screen.getByText('Generate Proposal'));

    expect(defaultProps.onGenerate).toHaveBeenCalledOnce();
    const [notes, projectType] = defaultProps.onGenerate.mock.calls[0];
    expect(notes).toContain('PROJECT TYPE:');
    expect(notes).toContain('AI & Automation');
    expect(notes).toContain('Build an AI chatbot for support');
    expect(projectType).toBe('ai_automation');
  });

  test('step 2 shows "Create" option when typing a name with no exact match', async () => {
    render(<ProposalWizard {...defaultProps} />);

    // Navigate to step 2
    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('Web Application'));
    fireEvent.click(screen.getByText('Continue'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients');
    });

    const searchInput = screen.getByPlaceholderText('Search existing clients or type a new name...');
    fireEvent.change(searchInput, { target: { value: 'New Corp' } });
    fireEvent.focus(searchInput);

    await waitFor(() => {
      expect(screen.getByText(/Create "New Corp"/)).toBeInTheDocument();
    });
  });

  test('clicking "Create" option calls POST /api/clients and sets clientId', async () => {
    const createResponse = { id: 'c-new', name: 'New Corp', org_id: 'org-1' };
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockClients) }) // GET /api/clients
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(createResponse) }); // POST /api/clients

    render(<ProposalWizard {...defaultProps} />);

    fireEvent.click(screen.getByText('Answer a few questions'));
    fireEvent.click(screen.getByText('Web Application'));
    fireEvent.click(screen.getByText('Continue'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients');
    });

    const searchInput = screen.getByPlaceholderText('Search existing clients or type a new name...');
    fireEvent.change(searchInput, { target: { value: 'New Corp' } });
    fireEvent.focus(searchInput);

    await waitFor(() => {
      expect(screen.getByText(/Create "New Corp"/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Create "New Corp"/));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/clients', expect.objectContaining({
        method: 'POST',
      }));
    });
  });
});
