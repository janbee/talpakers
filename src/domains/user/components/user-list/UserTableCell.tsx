import { UserStatusModel } from '../../../../api/index';
import * as React from 'react';
import { FC } from 'react';
import { Popup, Progress, TableCell } from 'semantic-ui-react';
import classNames from 'classnames';
import { GetColorUtil, GetUserStatusUtil } from '../../../../common/utils';
import { StrictTableCellProps } from 'semantic-ui-react/dist/commonjs/collections/Table/TableCell';
import dayjs from 'dayjs';
import {
  ALBERTA_TIMEZONE,
  convertToMT,
  getLastSundayToSaturdayDates,
  getMTDates,
  getSundayToSaturdayDates,
  isWithinSundayToSaturdayWeek,
  toMoney,
  UserSupabaseModel,
} from '@PlayAb/shared';
import UserBetDetails from '../user-bet-details/UserBetDetails';
import { toPascalCase } from '@react-native-community/cli-platform-android/build/commands/runAndroid/toPascalCase';
import { sumBy } from 'lodash';
import UserPubnubComponent from './UserPubnub';

interface UserTableCellProps extends StrictTableCellProps {
  user: UserSupabaseModel;
  buildId?: string;
}

export const AppBuildCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();

  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());
  const withdrawal = weeklySummary?.data.withdrawals?.[0];
  const needsVerification = user.data.userSession?.GPD?.PlayerIDVerificationRequired

  return (
    <TableCell className={'md:!min-w-[33%] md:!text-center'}>
      {needsVerification && (
        <Popup
          position="right center"
          trigger={
            <div
              className={classNames({
                'has-withdrawal rounded-full h-2 w-2 top-2 right-2 absolute cursor-pointer': true,
                'bg-red-dark': needsVerification,
              })}
            />
          }
          flowing
        >
          <Popup.Header>
            {needsVerification && (
              <div className={'withdrawal-header'}>
                <span>Verification Required</span>
              </div>
            )}
          </Popup.Header>
        </Popup>
      )}
      {!!withdrawal && (
        <>
          {[
            {
              Declined: withdrawal.TransactionStatus === 'Declined',
              Pending: withdrawal.TransactionStatus === 'Pending',
              Approved: withdrawal.TransactionStatus === 'Approved',
              Processing: ['In Process', 'Sending to Processor'].includes(withdrawal.TransactionStatus),
            },
          ].map((status, index) => (
            <Popup
              key={index}
              position="right center"
              trigger={
                <div
                  className={classNames({
                    'has-withdrawal rounded-full h-2 w-2 top-2 right-2 absolute cursor-pointer': true,
                    'bg-red-dark': status.Declined,
                    'bg-yellow-dark': status.Pending,
                    'bg-green-dark': status.Approved,
                    'bg-blue-dark': status.Processing,
                  })}
                />
              }
              flowing
            >
              <Popup.Header>
                <div className={'withdrawal-header'}>
                  <span>
                    Withdrawal (
                    <span
                      className={classNames({
                        'text-yellow-light': status.Pending,
                        'text-green-light': status.Approved,
                        'text-blue-light': status.Processing,
                      })}
                    >
                      {withdrawal?.TransactionStatus}
                    </span>
                    )
                  </span>
                  <span className={`transaction-wrap`}>
                    {` ${withdrawal?.TransactionDateTime && dayjs(withdrawal.TransactionDateTime).fromNow()}`}
                  </span>
                </div>
              </Popup.Header>
              <Popup.Content>
                <div>{`${withdrawal?.PaymentMethodInfo} ${toMoney(withdrawal?.Amount ?? 0)}`}</div>
              </Popup.Content>
            </Popup>
          ))}
        </>
      )}

      <Popup
        position="right center"
        on={'click'}
        trigger={
          <span onClick={(event) => event.stopPropagation()} className={`text-white hover:text-white`}>
            {user.data.build}
          </span>
        }
        flowing
      >
        <Popup.Content className={'min-h-6'}>
          <UserPubnubComponent user={user} />
        </Popup.Content>
      </Popup>
    </TableCell>
  );
};

export const StatusCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const userStatus = GetUserStatusUtil(user);

  return (
    <TableCell className={'md:!min-w-[33%] md:!text-right'} textAlign={'center'}>
      {[userStatus].map((s, statusInd) => {
        let className = 'text-green-light cursor-pointer';
        let FIcon = <i key={statusInd} className="fa-solid fa-circle-check  text-green-dark cursor-pointer" />;
        if (s === UserStatusModel.InProgress) {
          className = 'text-yellow-light cursor-pointer';
          FIcon = <i key={statusInd} className="fa-solid fa-basketball  text-yellow-dark cursor-pointer" />;
        } else if (s === UserStatusModel.IsWaiting) {
          className = 'text-red-light cursor-pointer';
          FIcon = <i key={statusInd} className="fa-solid fa-circle-stop  text-red-dark cursor-pointer" />;
        }
        return (
          <Popup key={statusInd} position="top center" trigger={FIcon} mouseEnterDelay={1500} mouseLeaveDelay={500}>
            <span className={className}>{s}</span>
          </Popup>
        );
      })}
    </TableCell>
  );
};

export const VersionCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  return (
    <TableCell className={'md:hidden'} user={user} collapsing>
      <Popup
        position="right center"
        trigger={<span>{user.data.version}</span>}
        flowing
        disabled={!user.data.codePushVersion}
      >
        <Popup.Content>
          <span className={'text-green-light'}>{user.data.codePushVersion}</span>
        </Popup.Content>
      </Popup>
    </TableCell>
  );
};

export const WeeklySummaryCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();

  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());

  const totalEarnings = weeklySummary?.data.totalEarnings || 0;
  const winnings = weeklySummary?.data.winnings || 0;
  const bonus = weeklySummary?.data.potentialBonus || 0;

  return (
    <TableCell className={'md:flex-1'} textAlign={'center'}>
      <div className={'week-summary-wrap flex justify-evenly'}>
        <span
          className={classNames({
            'block w-[50px]': true,
            'text-green-dark': bonus > 0,
          })}
        >
          {toMoney(bonus)}
        </span>
        {' + '}
        <span
          className={classNames({
            'block w-[50px]': true,
            'text-green-dark': totalEarnings > 0,
            'text-red-dark': totalEarnings < 0,
          })}
        >
          {toMoney(totalEarnings)}
        </span>
        {' = '}
        <span
          className={classNames({
            'block w-[50px]': true,
            'text-green-dark': winnings > 0,
            'text-red-dark': winnings < 0,
          })}
        >
          {toMoney(winnings)}
        </span>
      </div>
    </TableCell>
  );
};

export const WeeklyProgressCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());
  const totalSettledBets = weeklySummary?.data.totalSettledBets || 0;
  const totalOpenBets = weeklySummary?.data.totalOpenBets || 0;
  const totalStaked = totalSettledBets + totalOpenBets;

  return (
    <TableCell className={'md:w-full'} textAlign={'center'}>
      <Progress
        inverted
        success={weeklySummary?.data.done === true && totalStaked !== 0}
        precision={0}
        value={Math.floor(totalStaked)}
        progress={'percent'}
        total={1000}
        label={toMoney(totalStaked)}
      />
    </TableCell>
  );
};

export const BetsCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());
  const bets = {
    open: weeklySummary?.data.openBets ?? 0,
    settled: weeklySummary?.data.settledBets ?? 0,
  };

  return (
    <TableCell className={'md:w-[60px]'}>
      {[bets].map(({ open, settled }, betsIndex) => {
        return (
          <div key={betsIndex}>
            <Popup
              className={'w-[500px] max-h-96 !p-0 h-96'}
              position="bottom center"
              on={'click'}
              trigger={
                <div className={'cursor-pointer flex justify-between'} onClick={(event) => event.stopPropagation()}>
                  <span>{open}</span>
                  <span>-</span>
                  <span>{settled}</span>
                </div>
              }
              flowing
            >
              <UserBetDetails user={user} />
            </Popup>
          </div>
        );
      })}
    </TableCell>
  );
};

export const NextWithdrawalCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;

  const maintainCash = user.data.userSession?.autoCashout?.maintainCash ?? 100;
  const fixedAmount = (user.data.userSession?.autoCashout?.fixedAmount ?? 900) + maintainCash;
  const cashout = user.data.userSession?.cashout ?? 0;
  const cash = user.data.userSession?.cash ?? 0;
  const cashoutPercent = Math.floor((cashout / fixedAmount) * 100);

  const nextCashOutPercent = (cashout / fixedAmount) * -100 + 100;
  const bgColor = GetColorUtil(nextCashOutPercent, 100);



  return (
    <TableCell className={'md:hidden'}>
      <div className={'flex justify-between'}>
        <Popup
          position="left center"
          trigger={<span style={{ color: bgColor }}>{toMoney(cashout.toFixed(0), 0)}</span>}
          flowing
        >
          <Popup.Header>
            <span className={'text-green-light'}>Current Cash - {toMoney(cash, 0)}</span>
          </Popup.Header>
          <Popup.Header>
            <span className={'text-green-light'}>Cashout at - {`${cashoutPercent}%`}</span>
          </Popup.Header>

        </Popup>
        <span>/</span>
        <span>{toMoney(fixedAmount, 0)}</span>
      </div>
    </TableCell>
  );
};

export const BetRestrictedCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();

  const weeklySummary = user.data.weeklySummary?.find((item) => {
    return item.data.weekStart === weekStart.toISOString();
  });

  const hasBetRestriction = weeklySummary?.data.metadata?.['hasMinimumBetRestriction'];
  return (
    <TableCell className={'md:hidden relative'} textAlign={'center'}>
      {hasBetRestriction && (
        <Popup position="left center" trigger={<span className={'text-red-dark'}>true</span>} flowing>
          <Popup.Header>
            <span className={'text-red-light'}>{dayjs(hasBetRestriction).fromNow()}</span>
          </Popup.Header>
        </Popup>
      )}
    </TableCell>
  );
};

/*export const MongoFailedUpdate: FC<UserTableCellProps> = (props) => {
  const { user } = props;

  const isNewWeek = !isWithinSundayToSaturdayWeek(user?.data?.weeklyStatus?.startDate);
  const hasFailedUpdates = isNewWeek ? null : user.data.weeklyStatus?.mongoUpdateFailed === true;

  return (
    <TableCell className={'relative'} {...omit(props, ['user'])}>
      {hasFailedUpdates && <span className={'text-red-dark'}>true</span>}
    </TableCell>
  );
};*/

export const BonusCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const { weekStart: lastWeekStart } = getLastSundayToSaturdayDates();
  const weeklySummary = user.data.weeklySummary?.find((item) => {
    return item.data.weekStart === weekStart.toISOString();
  });
  const lastWeeklySummary = user.data.weeklySummary?.find((item) => {
    return item.data.weekStart === lastWeekStart.toISOString();
  });
  const bonus = weeklySummary?.data.bonuses?.[0]
  const potentialBonus = lastWeeklySummary?.data.potentialBonus || 0;
  const Amount = bonus?.Amount || 0;
  const isRed = Amount > 0 && Amount < potentialBonus;
  const isGreen = Amount > 0 && Amount === potentialBonus;


  const wageringReq = user.data.userSession?.walletData?.RemainingWageringBets || 0;

  return (
    <TableCell onClick={(event: any) => event.stopPropagation()} textAlign={'center'} className={'relative md:hidden'}>
      <Popup
        position="top center"
        disabled={!Amount}
        trigger={
          <div className={'flex justify-between'}>
            <span
              className={classNames({
                'cursor-pointer relative': true,
                'text-green-dark': isGreen,
                'text-red-dark': isRed,
              })}
            >
              <div
                className={classNames({
                  'rounded-full size-1.5 -top-1 -right-2 absolute cursor-pointer': true,
                  hidden: wageringReq === 0,
                  'bg-red-dark': !!wageringReq,
                })}
              />
              {toMoney(Amount || 0, 0)}
            </span>
            <span>-</span>
            <span> {toMoney(potentialBonus, 0)}</span>
          </div>
        }
        flowing
      >
        <Popup.Header className={'text-green-light'}>
          <span>{dayjs(bonus?.TransactionDateTime).fromNow()}</span>
        </Popup.Header>
        {wageringReq > 0 && (
          <Popup.Header className={'text-red-light'}>
            <span>Wagering Requirements :{toMoney(wageringReq)}</span>
          </Popup.Header>
        )}
      </Popup>
    </TableCell>
  );
};

export const LastWeekWinningsCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const { weekStart: lastWeekStart } = getLastSundayToSaturdayDates();
  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());
  const lastWeekSummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === lastWeekStart.toISOString());

  const weeklyBonus = sumBy(weeklySummary?.data.bonuses, (bonus) => {
    return bonus.Amount;
  });
  const totalEarnings = lastWeekSummary?.data.totalEarnings || 0;

  const lastWeekWinnings = totalEarnings + weeklyBonus;

  return (
    <TableCell onClick={(event: any) => event.stopPropagation()} className={'relative md:hidden'} textAlign={'center'}>
      <span
        className={classNames({
          'text-green-dark': lastWeekWinnings > 0,
          'text-red-dark': lastWeekWinnings < 0,
        })}
      >
        {toMoney(lastWeekWinnings, 0)}
      </span>
    </TableCell>
  );
};

export const LottoTicketsCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const tickets = Array.isArray(user.data.lottoTickets) ? user.data.lottoTickets : [];

  const LOTTO_PRICES: Record<string, number> = {
    Lotto649: 3,
    LottoMax: 6,
    DailyGrand: 3,
    WesternMax: 2,
    Western649: 1,
  };

  const getTicketPrice = (ticket: any): number => {
    if (ticket.IsFreeGame) return 0;
    if (ticket.TotalTicketGameCost > 0) return ticket.TotalTicketGameCost;

    const basePrice = LOTTO_PRICES[ticket.CSGameCode] ?? 0;
    const extraPrice = ticket.AddOnValue === 'Yes' ? 1 : 0;
    const lines = ticket.NumberOfLines ?? (Array.isArray(ticket.Lines) ? ticket.Lines.length : 1);
    const draws = ticket.NumberOfTicketDraws ?? 1;

    return (basePrice + extraPrice) * lines * draws;
  };

  return (
    <TableCell className={'relative md:hidden'} textAlign={'center'}>
      <Popup
        on="hover"
        position="top center"
        disabled={!tickets.length}
        flowing
        trigger={
          <span
            className={classNames({
              'text-green-dark cursor-pointer': tickets.length,
            })}
            onClick={(e) => e.stopPropagation()}
          >
            {tickets.length} / {toMoney(user.data.totalPurchases || 0, 0)}
          </span>
        }
      >
        <Popup.Content>
          {tickets.map((ticket, index) => {
            const selections = (Array.isArray(ticket.Lines) ? ticket.Lines : []).flatMap(
              (line) => line.PlayerSelection?.LinesSelections ?? []
            );
            const price = getTicketPrice(ticket);

            return (
              <div
                key={`${ticket.TicketId}-${index}`}
                className={classNames('flex flex-col gap-y-1 py-1 text-left', {
                  'border-t border-neutral-700': index > 0,
                })}
              >
                <div className={'flex flex-row justify-between gap-x-6 items-center'}>
                  <span className={'flex flex-row items-center gap-x-2 whitespace-nowrap'}>
                    <span className={'font-semibold'}>{ticket.GameName}</span>
                    <span className={'text-green-light font-medium'}>{toMoney(price, 2)}</span>
                    {ticket.AddOnValue === 'Yes' && (
                      <span className={'text-[10px] text-neutral-400'}>(+EXTRA)</span>
                    )}
                  </span>
                  <span className={'text-neutral-400 whitespace-nowrap'}>
                    {dayjs(ticket.DrawDate).format('MMM D, YYYY h:mm A')}
                  </span>
                </div>
                {selections.map((selection, sIndex) => (
                  <div key={sIndex} className={'flex flex-row items-center gap-x-2'}>
                    <span className={'flex flex-row gap-x-1'}>
                      {(Array.isArray(selection.Base) ? selection.Base : []).map((num) => (
                        <span
                          key={num}
                          className={
                            'bg-neutral-700 text-white rounded-full h-5 w-5 text-[10px] flex items-center justify-center'
                          }
                        >
                          {num}
                        </span>
                      ))}
                    </span>
                    {!!selection.Extra?.length && (
                      <span className={'flex flex-row gap-x-1'}>
                        {selection.Extra.map((extra, eIndex) => (
                          <span
                            key={`${extra}-${eIndex}`}
                            className={
                              'bg-yellow-dark text-dark rounded-full h-5 w-5 text-[10px] flex items-center justify-center'
                            }
                          >
                            {extra}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </Popup.Content>
      </Popup>
    </TableCell>
  );
};

export const TotalDepositsCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const totalWD = user.data.totalWithdrawals || 0;
  const totalDP = user.data.totalDeposits || 0;
  const total = totalWD - totalDP;
  const deposits = Array.isArray(user.data.deposits) ? user.data.deposits : [];

  return (
    <TableCell className={'relative md:hidden flex justify-evenly'} textAlign={'center'}>
      <span className={'block w-full text-green-dark'}>{toMoney(totalWD, 0)}</span>
      {' - '}
      <Popup
        className={'!w-[320px]'}
        position="bottom center"
        on="click"
        flowing
        trigger={
          <span
            className={'block w-full text-red-dark cursor-pointer'}
            onClick={(event) => event.stopPropagation()}
          >
            {toMoney(totalDP, 0)}
          </span>
        }
      >
        <Popup.Header className={'text-red-light'}>
          <span>Latest Deposits</span>
        </Popup.Header>
        <Popup.Content className={'max-h-72 overflow-y-auto'}>
          {deposits.length === 0 ? (
            <div className={'py-2 text-center text-neutral-400'}>No deposits yet</div>
          ) : (
            deposits.map((deposit, index) => (
              <div
                key={`${deposit.TransactionID}-${index}`}
                className={classNames(
                  'flex flex-row items-center justify-between gap-x-4 py-1 text-left',
                  { 'border-t border-neutral-700': index > 0 },
                )}
              >
                <span className={'whitespace-nowrap text-neutral-400'}>
                  {dayjs(deposit.TransactionDateTime).fromNow()}
                </span>
                <span className={'flex-1 truncate text-white'}>
                  {deposit.PaymentMethodInfo?.replace('INTERAC e-Transfer®: ', '')}
                </span>
                <span className={'whitespace-nowrap text-green-light'}>
                  {toMoney(deposit.Amount, 0)}
                </span>
              </div>
            ))
          )}
        </Popup.Content>
      </Popup>
      {' = '}
      <span
        className={classNames({
          'block w-full': true,
          'text-red-dark': total < 0,
          'text-green-dark': total > 0,
        })}
      >
        {toMoney(total, 0)}
      </span>
    </TableCell>
  );
};

export const LifetimeLossCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;

  const lifeTimeLoss = user.data.userSession?.GPD?.lifetimeWinAndLoss || '0.00';
  return (
    <TableCell className={'relative md:hidden'} textAlign={'center'}>
      <span className={'text-red-dark'}>{toMoney(lifeTimeLoss)}</span>
    </TableCell>
  );
};

export const FreeBetCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());

  const freeBets = weeklySummary?.data?.freeBets || [];

  return (
    <TableCell className={'relative md:hidden'} textAlign={'center'}>
      <Popup
        position="top center"
        trigger={<span>{!!freeBets.length && <span className={'text-green-dark'}>{freeBets.length}</span>}</span>}
        flowing
      >
        {freeBets.map((t) => (
          <Popup.Header key={t.PlayerBonusID} className={'text-green-light'}>
            <span>{toMoney(t.BonusAmount)}</span>
            <span> - </span>
            <span>{dayjs(t.FreeGameUsageExpirationDateTime).fromNow()}</span>
          </Popup.Header>
        ))}
      </Popup>
    </TableCell>
  );
};

export const AutoLoginCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;

  return (
    <TableCell
      className={classNames({
        'md:hidden': true,
        'text-green-dark': !!user.data?.settings?.electronAutoLogin,
        'text-red-dark': !user.data?.settings?.electronAutoLogin,
      })}
      collapsing
      textAlign={'center'}
    >
      {`${!!user.data?.settings?.electronAutoLogin}`}
    </TableCell>
  );
};

export const LastLoginCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;

  const lastUpdate = new Date(user.data.userSession?.GPD?.lastLogin || user.updatedAt || new Date());
  const lastUpdate$ = dayjs(lastUpdate).tz(ALBERTA_TIMEZONE);
  const hoursPassed = dayjs.duration(-lastUpdate$.diff(Date.now())).asHours();
  const bgColor = GetColorUtil(hoursPassed, 72);

  return (
    <TableCell className={'relative'} textAlign={'center'}>
      <span style={{ color: bgColor }}>{getMTDates().fromNow(convertToMT(lastUpdate))} </span>
    </TableCell>
  );
};

export const ActiveCell: FC<UserTableCellProps> = (props) => {
  const { user } = props;
  const { weekStart } = getSundayToSaturdayDates();
  const weeklySummary = user?.data.weeklySummary?.find((item) => item.data.weekStart === weekStart.toISOString());

  const date = user.updatedAt || user.createdAt || new Date();
  const lastUpdate = new Date(date);
  const metadata = weeklySummary?.data.metadata;
  const lastUpdate$ = dayjs(lastUpdate).tz(ALBERTA_TIMEZONE);
  const minutesPassed = dayjs.duration(-lastUpdate$.diff(Date.now())).asMinutes();

  const bgColor = GetColorUtil(minutesPassed, 30);

  const notifications = [];
  const twoFactorAuthValue = user.data?.userSession?.TWO_FACTOR_AUTH;

  if (typeof twoFactorAuthValue !== 'string' || !user.data.userSession?.TWO_FACTOR_AUTH) {
    notifications.push('Missing TWO_FACTOR_AUTH');
  }

  Object.keys(metadata || {}).forEach((key) => {
    if (metadata?.[key]) {
      notifications.push(`${toPascalCase(key)} ${dayjs(metadata[key]).tz(ALBERTA_TIMEZONE).fromNow()}`);
    }
  });

  return (
    <TableCell className={'relative md:flex-1 md:!text-right'} textAlign={'center'}>
      <Popup
        position="left center"
        trigger={
          <div
            className={classNames({
              'rounded-full h-2 w-2 top-2 right-2 absolute cursor-pointer': notifications.length,
              'bg-red-light': true,
            })}
          />
        }
        flowing
      >
        {notifications.map((t) => (
          <Popup.Header key={t}>
            <span
              className={classNames({
                'text-red-light': true,
              })}
            >
              {t}
            </span>
          </Popup.Header>
        ))}
      </Popup>
      <span style={{ color: bgColor }}>{getMTDates().fromNow(convertToMT(lastUpdate))} </span>
    </TableCell>
  );
};
