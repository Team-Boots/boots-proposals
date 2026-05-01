import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ProposalCommandCenter from '@/components/ProposalCommandCenter';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/components/BootsLogo', () => ({
  BootsAvatarMark: ({ size }: { size?: number }) => (
    <div data-testid="boots-avatar" data-size={size} />
  ),
}));

const WELCOME_KEY = 'boots_welcome_tour_banner_dismissed';

function defaultProps(overrides: Partial<React.ComponentProps<typeof ProposalCommandCenter>> = {}) {
  return {
    firstName: 'Damara',
    hasBrainData: true,
    showWelcomeBannerInitial: false,
    uploadDocsEnabled: false,
    ...overrides,
  };
}

describe('<ProposalCommandCenter />', () => {
  beforeEach(() => {
    mockPush.mockClear();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  test('greets the user by first name', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    expect(screen.getByText(/Hey Damara\./)).toBeInTheDocument();
  });

  test('renders all four action cards', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    expect(screen.getByTestId('card-chat')).toBeInTheDocument();
    expect(screen.getByTestId('card-notes')).toBeInTheDocument();
    expect(screen.getByTestId('card-upload')).toBeInTheDocument();
    expect(screen.getByTestId('card-template')).toBeInTheDocument();
  });

  test('does not render an Agent / Full-Service Draft card', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    expect(screen.queryByText(/Agent to Proposal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Full-Service Draft/i)).not.toBeInTheDocument();
  });

  test('Chat card routes to /proposals/new/chat', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    fireEvent.click(screen.getByTestId('card-chat'));
    expect(mockPush).toHaveBeenCalledWith('/proposals/new/chat');
  });

  test('Notes card routes to /proposals/new/notes', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    fireEvent.click(screen.getByTestId('card-notes'));
    expect(mockPush).toHaveBeenCalledWith('/proposals/new/notes');
  });

  test('Build Template card routes to /templates/new', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    fireEvent.click(screen.getByTestId('card-template'));
    expect(mockPush).toHaveBeenCalledWith('/templates/new');
  });

  test('Upload Docs card is disabled when uploadDocsEnabled=false and shows Coming soon', () => {
    render(<ProposalCommandCenter {...defaultProps({ uploadDocsEnabled: false })} />);
    const card = screen.getByTestId('card-upload') as HTMLButtonElement;
    expect(card.disabled).toBe(true);
    expect(screen.getByText(/coming soon/i)).toBeInTheDocument();
    fireEvent.click(card);
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('Upload Docs card routes when uploadDocsEnabled=true', () => {
    render(<ProposalCommandCenter {...defaultProps({ uploadDocsEnabled: true })} />);
    const card = screen.getByTestId('card-upload') as HTMLButtonElement;
    expect(card.disabled).toBe(false);
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    fireEvent.click(card);
    expect(mockPush).toHaveBeenCalledWith('/proposals/new/upload');
  });

  test('first-time brain banner shows when hasBrainData=false', () => {
    render(<ProposalCommandCenter {...defaultProps({ hasBrainData: false })} />);
    expect(screen.getByTestId('first-time-banner')).toBeInTheDocument();
  });

  test('first-time brain banner hidden when hasBrainData=true', () => {
    render(<ProposalCommandCenter {...defaultProps({ hasBrainData: true })} />);
    expect(screen.queryByTestId('first-time-banner')).not.toBeInTheDocument();
  });

  test('welcome banner respects prior localStorage dismissal', () => {
    window.localStorage.setItem(WELCOME_KEY, 'true');
    render(<ProposalCommandCenter {...defaultProps({ showWelcomeBannerInitial: true })} />);
    expect(screen.queryByTestId('welcome-banner')).not.toBeInTheDocument();
  });

  test('dismissing welcome banner persists to localStorage', () => {
    render(<ProposalCommandCenter {...defaultProps({ showWelcomeBannerInitial: true })} />);
    const banner = screen.getByTestId('welcome-banner');
    expect(banner).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/dismiss welcome tour banner/i));
    expect(window.localStorage.getItem(WELCOME_KEY)).toBe('true');
    expect(screen.queryByTestId('welcome-banner')).not.toBeInTheDocument();
  });

  test('catch-all input submits to /proposals/new/chat with q query param', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    const input = screen.getByTestId('catchall-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'help me draft a SOW for Acme' } });
    fireEvent.click(screen.getByTestId('catchall-submit'));
    expect(mockPush).toHaveBeenCalledWith(
      '/proposals/new/chat?q=help%20me%20draft%20a%20SOW%20for%20Acme',
    );
  });

  test('catch-all submit is no-op for empty / whitespace-only input', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    const input = screen.getByTestId('catchall-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('catchall-submit'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('skip-to-blank-editor link routes to /new', () => {
    render(<ProposalCommandCenter {...defaultProps()} />);
    fireEvent.click(screen.getByTestId('skip-to-blank'));
    expect(mockPush).toHaveBeenCalledWith('/new');
  });
});
