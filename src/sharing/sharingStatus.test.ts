import {
  sharingStatus,
  sharingNotice,
  MOVED_MESSAGE,
  REFUSED_MESSAGE,
  TOO_BIG_MESSAGE,
  UNREACHABLE_MESSAGE,
} from './sharingStatus';

describe('sharingStatus', () => {
  it('offers to share a Battle that is not shared', () => {
    expect(sharingStatus('notShared', null)).toEqual({
      word: 'Share',
      phoneWord: 'Off',
      tone: 'idle',
      name: 'Share: Sharing Off',
    });
  });

  it('is Live while sharing with nothing wrong', () => {
    expect(sharingStatus('sharing', 'connected')).toMatchObject({
      word: 'Live',
      phoneWord: 'Live',
      tone: 'live',
      name: 'Sharing: Live',
    });
    expect(sharingStatus('sharing', null).word).toBe('Live');
  });

  it('is Suspended while suspended', () => {
    expect(sharingStatus('suspended', null)).toMatchObject({
      word: 'Suspended',
      tone: 'waiting',
      name: 'Sharing: Suspended',
    });
  });

  it('says sharing is in another tab once it moved', () => {
    expect(sharingStatus('suspended', 'moved')).toMatchObject({
      word: 'In another tab',
      phoneWord: 'Problem',
      tone: 'problem',
      name: 'Sharing Problem: In another tab',
    });
  });

  it.each(['refused', 'tooBig', 'unreachable'] as const)(
    'says sharing is not reaching Players when %s',
    (notice) => {
      expect(sharingStatus('sharing', notice)).toMatchObject({
        word: 'Not reaching Players',
        phoneWord: 'Problem',
        tone: 'problem',
        name: 'Sharing Problem: Not reaching Players',
      });
    },
  );
});

describe('sharingNotice', () => {
  it('has nothing to say while all is well', () => {
    expect(sharingNotice('notShared', null)).toBeNull();
    expect(sharingNotice('sharing', 'connected')).toBeNull();
    expect(sharingNotice('sharing', 'connecting')).toBeNull();
    expect(sharingNotice('suspended', null)).toBeNull();
  });

  it('offers to resume here once sharing moved to another tab', () => {
    expect(sharingNotice('suspended', 'moved')).toEqual({
      text: MOVED_MESSAGE,
      action: 'resume',
    });
  });

  it('offers to try again once the relay refused the connection', () => {
    expect(sharingNotice('sharing', 'refused')).toEqual({ text: REFUSED_MESSAGE, action: 'retry' });
  });

  it('has no action for a Battle too big to share or a relay out of reach', () => {
    expect(sharingNotice('sharing', 'tooBig')).toEqual({ text: TOO_BIG_MESSAGE });
    expect(sharingNotice('sharing', 'unreachable')).toEqual({ text: UNREACHABLE_MESSAGE });
  });

  it('forgets a connection problem once sharing is suspended', () => {
    expect(sharingNotice('suspended', 'unreachable')).toBeNull();
  });
});
