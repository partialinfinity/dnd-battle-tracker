import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps, ReactNode } from 'react';
import TabListWithAllProps from './TabList';

// The cases leave out the ids, which they are not about.
const TabList = TabListWithAllProps as (
  props: Partial<ComponentProps<typeof TabListWithAllProps>>,
) => ReactNode;

const tabs = [
  {
    label: 'one',
    id: 'one',
  },
  {
    label: 'two',
    id: 'two',
  },
];
const panels = ['panel one', 'panel two'];

describe('TabList', () => {
  it('selects the first tab by default', () => {
    render(<TabList tabs={tabs} panels={panels} />);
    const tab = screen.getByRole('tab', { name: 'one' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
  });

  it('does not select the other tabs by default', () => {
    render(<TabList tabs={tabs} panels={panels} />);
    const tab = screen.getByRole('tab', { name: 'two' });
    expect(tab).toHaveAttribute('aria-selected', 'false');
  });

  it('shows the first panel by default', () => {
    render(<TabList tabs={tabs} panels={panels} />);
    const tabPanel = screen.getByRole('tabpanel', { name: 'one' });
    expect(tabPanel).toBeVisible();
  });

  it('shows the other panels by default', () => {
    render(<TabList tabs={tabs} panels={panels} />);
    const tabPanel = screen.queryByRole('tabpanel', { name: 'two' });
    expect(tabPanel).toBeNull();
  });

  it('selects another tab on click', async () => {
    const user = userEvent.setup();
    render(<TabList tabs={tabs} panels={panels} />);
    const tabOne = screen.getByRole('tab', { name: 'one' });
    const tabTwo = screen.getByRole('tab', { name: 'two' });
    await user.click(tabTwo);
    expect(tabOne).toHaveAttribute('aria-selected', 'false');
    expect(tabTwo).toHaveAttribute('aria-selected', 'true');
  });

  describe('keyboard', () => {
    const threeTabs = [...tabs, { label: 'three', id: 'three' }];
    const threePanels = [...panels, 'panel three'];
    const renderThree = () => {
      const user = userEvent.setup();
      render(<TabList tabs={threeTabs} panels={threePanels} />);
      const [one, two, three] = ['one', 'two', 'three'].map((name) =>
        screen.getByRole('tab', { name }),
      );
      return { user, one, two, three };
    };

    it('leaves only the selected tab in the tab order', async () => {
      const { user, one, two, three } = renderThree();
      expect(one).toHaveAttribute('tabindex', '0');
      expect(two).toHaveAttribute('tabindex', '-1');
      expect(three).toHaveAttribute('tabindex', '-1');
      await user.click(two);
      expect(one).toHaveAttribute('tabindex', '-1');
      expect(two).toHaveAttribute('tabindex', '0');
    });

    it('tabs into the tab list on the selected tab', async () => {
      const { user, two } = renderThree();
      await user.click(two);
      two.blur();
      await user.tab();
      expect(two).toHaveFocus();
    });

    it('moves to and selects the next tab with the right arrow', async () => {
      const { user, one, two } = renderThree();
      one.focus();
      await user.keyboard('{ArrowRight}');
      expect(two).toHaveFocus();
      expect(two).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel', { name: 'two' })).toHaveTextContent('panel two');
    });

    it('wraps from the last tab to the first with the right arrow', async () => {
      const { user, one, three } = renderThree();
      await user.click(three);
      await user.keyboard('{ArrowRight}');
      expect(one).toHaveFocus();
      expect(one).toHaveAttribute('aria-selected', 'true');
    });

    it('moves to the previous tab with the left arrow, wrapping to the last', async () => {
      const { user, one, two, three } = renderThree();
      await user.click(two);
      await user.keyboard('{ArrowLeft}');
      expect(one).toHaveFocus();
      await user.keyboard('{ArrowLeft}');
      expect(three).toHaveFocus();
      expect(three).toHaveAttribute('aria-selected', 'true');
    });

    it('jumps to the first tab with Home and the last with End', async () => {
      const { user, one, two, three } = renderThree();
      await user.click(two);
      await user.keyboard('{End}');
      expect(three).toHaveFocus();
      expect(three).toHaveAttribute('aria-selected', 'true');
      await user.keyboard('{Home}');
      expect(one).toHaveFocus();
      expect(one).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('shows another panel when its tab is clicked', async () => {
    const user = userEvent.setup();
    render(<TabList tabs={tabs} panels={panels} />);
    const tabTwo = screen.getByRole('tab', { name: 'two' });
    await user.click(tabTwo);
    const panelOne = screen.queryByRole('tabpanel', { name: 'one' });
    const panelTwo = screen.queryByRole('tabpanel', { name: 'two' });
    expect(panelOne).toBeNull();
    expect(panelTwo).toBeVisible();
  });
});
